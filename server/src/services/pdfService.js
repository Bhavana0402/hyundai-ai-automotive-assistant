import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import zlib from 'node:zlib';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export const KNOWN_MODELS = [
  'Hyundai Alcazar',
  'Hyundai Creta',
  'Hyundai i20',
  'Hyundai Aura',
  'Hyundai Verna',
  'Hyundai Venue',
  'Hyundai Exter',
  'Hyundai Tucson',
  'Hyundai Grand i10 Nios',
  'Hyundai Ioniq 5',
];

const MODEL_PATTERNS = [
  { model: 'Hyundai Alcazar', regex: /\balcazar\b/i },
  { model: 'Hyundai Creta', regex: /\bcreta\b/i },
  { model: 'Hyundai i20', regex: /\bi20\b/i },
  { model: 'Hyundai Aura', regex: /\baura\b/i },
  { model: 'Hyundai Verna', regex: /\bverna\b/i },
  { model: 'Hyundai Venue', regex: /\bvenue\b/i },
  { model: 'Hyundai Exter', regex: /\bexter\b/i },
  { model: 'Hyundai Tucson', regex: /\btucson\b/i },
  { model: 'Hyundai Grand i10 Nios', regex: /\b(grand\s*i10|nios)\b/i },
  { model: 'Hyundai Ioniq 5', regex: /\bioniq\s*5\b/i },
];

export function detectVehicleModel(text = '', filename = '') {
  const combined = `${filename}\n${text.slice(0, 3000)}`;
  for (const entry of MODEL_PATTERNS) {
    if (entry.regex.test(combined)) {
      return entry.model;
    }
  }
  return 'Hyundai Vehicle';
}

export function extractModelsMentioned(query = '') {
  const matched = [];
  for (const entry of MODEL_PATTERNS) {
    if (entry.regex.test(query)) {
      matched.push(entry.model);
    }
  }
  return matched;
}

function decodeWinAnsiByte(byte) {
  const winAnsiMap = {
    0x80: '\u20AC', 0x82: '\u201A', 0x83: '\u0192', 0x84: '\u201E',
    0x85: '\u2026', 0x86: '\u2020', 0x87: '\u2021', 0x88: '\u02C6',
    0x89: '\u2030', 0x8A: '\u0160', 0x8B: '\u2039', 0x8C: '\u0152',
    0x8E: '\u017D', 0x91: '\u2018', 0x92: '\u2019', 0x93: '\u201C',
    0x94: '\u201D', 0x95: '\u2022', 0x96: '\u2013', 0x97: '\u2014',
    0x98: '\u02DC', 0x99: '\u2122', 0x9A: '\u0161', 0x9B: '\u203A',
    0x9C: '\u0153', 0x9E: '\u017E', 0x9F: '\u0178',
  };
  return winAnsiMap[byte] || String.fromCharCode(byte);
}

function decodePdfHex(hex) {
  const clean = hex.replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!Number.isNaN(code)) out += decodeWinAnsiByte(code);
  }
  return out;
}

function decodePdfLiteral(str) {
  return str
    .replace(/\\([nrtbf()\\])/g, (_, ch) => {
      const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
      return map[ch] || ch;
    })
    .replace(/\\([0-7]{1,3})/g, (_, oct) => decodeWinAnsiByte(parseInt(oct, 8)));
}

function extractTextFromContentStream(streamText) {
  const lines = [];
  const btRegex = /BT([\s\S]*?)ET/g;
  let btMatch;
  while ((btMatch = btRegex.exec(streamText)) !== null) {
    const block = btMatch[1];
    let blockText = '';
    const opRegex = /\[([\s\S]*?)\]\s*TJ|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|<([0-9a-fA-F\s]+)>\s*Tj/g;
    let opMatch;
    while ((opMatch = opRegex.exec(block)) !== null) {
      if (opMatch[1] !== undefined) {
        const inner = opMatch[1];
        const partRegex = /<([0-9a-fA-F\s]+)>|\(([^()\\]*(?:\\.[^()\\]*)*)\)|(-?\d+(?:\.\d+)?)/g;
        let partMatch;
        while ((partMatch = partRegex.exec(inner)) !== null) {
          if (partMatch[1] !== undefined) blockText += decodePdfHex(partMatch[1]);
          else if (partMatch[2] !== undefined) blockText += decodePdfLiteral(partMatch[2]);
          else if (Number(partMatch[3]) <= -120) blockText += ' ';
        }
      } else if (opMatch[2] !== undefined) {
        blockText += decodePdfLiteral(opMatch[2]);
      } else if (opMatch[3] !== undefined) {
        blockText += decodePdfHex(opMatch[3]);
      }
    }
    const cleaned = blockText.replace(/[ \t]+/g, ' ').trim();
    if (cleaned) lines.push(cleaned);
  }
  return lines.join('\n').trim();
}

function extractPdfPagesWithZlibFallback(buffer) {
  const raw = buffer.toString('latin1');
  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  const pages = [];
  let match;
  let pageNum = 0;

  while ((match = streamRegex.exec(raw)) !== null) {
    const rawStream = Buffer.from(match[1].replace(/\r?\n$/, ''), 'latin1');
    let content = '';
    try {
      content = zlib.inflateSync(rawStream).toString('latin1');
    } catch {
      content = rawStream.toString('latin1');
    }
    if (!/\bBT\b/.test(content) || !/\bT[jJ]\b/.test(content)) continue;
    const text = extractTextFromContentStream(content);
    if (text.length > 0) {
      pageNum += 1;
      pages.push({ pageNumber: pageNum, text });
    }
  }

  return {
    numPages: pages.length,
    pages,
    fullText: pages.map((p) => p.text).join('\n\n'),
  };
}

/**
 * Extracts text page-by-page from a PDF buffer using pdf-parse's pagerender hook,
 * with standalone Uint8Array isolation, v2.0.550 fallback, and zlib stream fallback.
 */
export async function extractPdfPages(filePath) {
  const buffer = await fs.readFile(filePath);
  const isolatedBytes = Uint8Array.from(buffer);

  const runPdfParse = async (version) => {
    const pages = [];
    let pageCounter = 0;

    const pagerender = async (pageData) => {
      pageCounter += 1;
      const textContent = await pageData.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: false,
      });

      let lastY = null;
      const lines = [];
      let currentLine = '';

      for (const item of textContent.items) {
        const y = item.transform ? Math.round(item.transform[5]) : null;
        const str = item.str || '';
        if (lastY !== null && y !== null && Math.abs(lastY - y) > 3) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = str;
        } else {
          currentLine += (currentLine && str && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') + str;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      const pageText = lines.join('\n').replace(/[ \t]+/g, ' ').trim();
      pages.push({ pageNumber: pageCounter, text: pageText });
      return pageText;
    };

    const opts = version ? { pagerender, version } : { pagerender };
    const result = await pdfParse(isolatedBytes, opts);
    return {
      numPages: result.numpages || pages.length,
      pages: pages.filter((p) => p.text.length > 0),
      fullText: pages.map((p) => p.text).join('\n\n'),
    };
  };

  try {
    const primary = await runPdfParse();
    if (primary.pages.length > 0) return primary;
  } catch {
    // Fall through to secondary parser
  }

  try {
    const secondary = await runPdfParse('v2.0.550');
    if (secondary.pages.length > 0) return secondary;
  } catch (err) {
    const fallback = extractPdfPagesWithZlibFallback(buffer);
    if (fallback.pages.length > 0) return fallback;
    throw err;
  }

  const fallback = extractPdfPagesWithZlibFallback(buffer);
  if (fallback.pages.length > 0) return fallback;
  return { numPages: 0, pages: [], fullText: '' };
}

const SECTION_HEADING_REGEX =
  /^(engine|powertrain|performance|safety|adas|comfort|convenience|technology|infotainment|connectivity|variants?|trims?|specifications?|dimensions|exterior|interior|seating|overview|highlights|key features|transmission|mileage|fuel)/i;

function inferSectionTitle(blockText, previousSection = 'Overview') {
  const lines = blockText.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 3)) {
    if (line.length <= 70 && SECTION_HEADING_REGEX.test(line)) {
      return line.replace(/[:\-]+$/, '').trim();
    }
    if (line.length <= 45 && /^[A-Z0-9 &/\-()]+$/.test(line) && /[A-Z]{3,}/.test(line)) {
      return line;
    }
  }
  return previousSection;
}

/**
 * Splits extracted PDF pages into semantically coherent overlapping chunks
 * while preserving page numbers and section headings.
 */
export function chunkPages(pages, vehicleModel, options = {}) {
  const maxChars = options.maxChars || 750;
  const overlapChars = options.overlapChars || 120;
  const chunks = [];
  let chunkIndex = 0;
  let currentSection = 'Overview';

  for (const page of pages) {
    const lines = page.text.split('\n').map((l) => l.trim()).filter(Boolean);
    let buffer = '';

    const pushChunk = (text) => {
      const cleaned = text.trim();
      if (cleaned.length < 25) return;
      currentSection = inferSectionTitle(cleaned, currentSection);
      chunks.push({
        chunkIndex,
        pageNumber: page.pageNumber,
        sectionTitle: currentSection,
        vehicleModel,
        content: cleaned,
        tokenCount: cleaned.split(/\s+/).length,
      });
      chunkIndex += 1;
    };

    for (const line of lines) {
      const isHeading =
        line.length <= 65 &&
        (SECTION_HEADING_REGEX.test(line) ||
          (/^[A-Z0-9 &/\-()]+$/.test(line) && /[A-Z]{3,}/.test(line)));

      if (isHeading && buffer.length > 180) {
        pushChunk(buffer);
        buffer = `${line}\n`;
        continue;
      }

      if (buffer.length + line.length + 1 > maxChars && buffer.length > 0) {
        pushChunk(buffer);
        const tail = buffer.slice(Math.max(0, buffer.length - overlapChars));
        const lastNewline = tail.indexOf('\n');
        const overlap = lastNewline !== -1 ? tail.slice(lastNewline + 1) : tail;
        buffer = (overlap ? `${overlap}\n` : '') + line;
      } else {
        buffer += (buffer ? '\n' : '') + line;
      }
    }

    if (buffer.trim()) {
      pushChunk(buffer);
    }
  }

  return chunks;
}
