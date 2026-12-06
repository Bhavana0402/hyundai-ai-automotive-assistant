import fs from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export const KNOWN_MODELS = [
  'Hyundai CRETA Electric',
  'Hyundai CRETA N Line',
  'Hyundai CRETA',
  'Hyundai BAYON',
  'Hyundai i20',
  'Hyundai Alcazar',
  'Hyundai Aura',
  'Hyundai Verna',
  'Hyundai Venue',
  'Hyundai Exter',
  'Hyundai Tucson',
  'Hyundai Grand i10 Nios',
  'Hyundai Ioniq 5',
];

const MODEL_PATTERNS = [
  { model: 'Hyundai CRETA Electric', regex: /\bcreta[\s_-]*(electric|ev)\b/i },
  { model: 'Hyundai CRETA N Line', regex: /\bcreta[\s_-]*n[\s_-]*line\b/i },
  { model: 'Hyundai CRETA', regex: /\bcreta\b/i },
  { model: 'Hyundai BAYON', regex: /\bbayon\b/i },
  { model: 'Hyundai i20', regex: /\bi20\b/i },
  { model: 'Hyundai Alcazar', regex: /\balcazar\b/i },
  { model: 'Hyundai Aura', regex: /\baura\b/i },
  { model: 'Hyundai Verna', regex: /\bverna\b/i },
  { model: 'Hyundai Venue', regex: /\bvenue\b/i },
  { model: 'Hyundai Exter', regex: /\bexter\b/i },
  { model: 'Hyundai Tucson', regex: /\btucson\b/i },
  { model: 'Hyundai Grand i10 Nios', regex: /\b(grand\s*i10|nios)\b/i },
  { model: 'Hyundai Ioniq 5', regex: /\bioniq[\s_-]*5\b/i },
];

export function detectVehicleModel(text = '', filename = '') {
  const textSample = text.slice(0, 3000);
  for (const entry of MODEL_PATTERNS) {
    if (entry.regex.test(textSample)) {
      return entry.model;
    }
  }
  for (const entry of MODEL_PATTERNS) {
    if (entry.regex.test(filename)) {
      return entry.model;
    }
  }
  return 'Hyundai Vehicle';
}

export function extractModelsMentioned(query = '') {
  const matched = [];
  let remaining = String(query);
  for (const entry of MODEL_PATTERNS) {
    if (entry.regex.test(remaining)) {
      matched.push(entry.model);
      const globalRegex = new RegExp(entry.regex.source, 'gi');
      remaining = remaining.replace(globalRegex, ' ');
    }
  }
  return matched;
}

/**
 * Extracts text page-by-page from a PDF buffer using pdf-parse's pagerender hook.
 */
export async function extractPdfPages(filePath) {
  const buffer = await fs.readFile(filePath);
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

  const result = await pdfParse(buffer, { pagerender });
  return {
    numPages: result.numpages || pages.length,
    pages: pages.filter((p) => p.text.length > 0),
    fullText: pages.map((p) => p.text).join('\n\n'),
  };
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
