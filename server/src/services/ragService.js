import {
  computeLocalEmbedding,
  cosineSimilarity,
  generateEmbedding,
  getActiveProviderConfig,
} from './embeddingService.js';
import { extractModelsMentioned } from './pdfService.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can', 'may', 'might',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how', 'tell', 'me',
  'about', 'give', 'list', 'please', 'compare', 'comparison', 'between', 'versus', 'vs',
  'across', 'hyundai', 'car', 'vehicle', 'model', 'models', 'best', 'good', 'better',
  'recommend', 'recommendation', 'suggest', 'choose', 'choosing', 'need', 'want', 'looking',
  'my', 'i', 'we', 'our', 'you', 'your', 'it', 'its', 'they', 'their', 'this', 'that',
  'these', 'those', 'all', 'key', 'features', 'feature', 'specs', 'specifications',
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.\-/+\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function computeLexicalScore(queryTokens, content, sectionTitle, vehicleModel) {
  if (!queryTokens.length) return 0;
  const textLower = `${vehicleModel} ${sectionTitle} ${content}`.toLowerCase();
  const titleLower = `${vehicleModel} ${sectionTitle}`.toLowerCase();
  let matchedWeight = 0;
  let totalWeight = 0;

  for (const token of queryTokens) {
    const isNumericOrSpec = /\d/.test(token) || token.length >= 6;
    const weight = isNumericOrSpec ? 1.5 : 1.0;
    totalWeight += weight;

    if (textLower.includes(token)) {
      const occurrences = textLower.split(token).length - 1;
      const tfBoost = 1 + Math.min(occurrences - 1, 3) * 0.2;
      const titleBoost = titleLower.includes(token) ? 1.25 : 1.0;
      matchedWeight += weight * tfBoost * titleBoost;
    }
  }

  return totalWeight > 0 ? Math.min(1, matchedWeight / (totalWeight * 1.25)) : 0;
}

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export async function retrieveRelevantChunks(db, query, options = {}) {
  const { documentIds = null, history = [], topK = 12 } = options;

  let docSql = `SELECT id, original_name, vehicle_model, status, page_count FROM documents WHERE status = 'indexed'`;
  const params = [];
  if (Array.isArray(documentIds) && documentIds.length > 0) {
    docSql += ` AND id IN (${documentIds.map(() => '?').join(',')})`;
    params.push(...documentIds);
  }
  const indexedDocs = db.prepare(docSql).all(...params);

  if (indexedDocs.length === 0) {
    return {
      indexedDocs: [],
      availableModels: [],
      mentionedModels: extractModelsMentioned(query),
      missingModels: extractModelsMentioned(query),
      chunks: [],
      maxScore: 0,
    };
  }

  const availableModels = [...new Set(indexedDocs.map((d) => d.vehicle_model))];

  let mentionedModels = extractModelsMentioned(query);
  if (mentionedModels.length === 0 && Array.isArray(history) && history.length > 0) {
    const recentUserText = history
      .slice(-4)
      .map((m) => m.content)
      .join(' ');
    mentionedModels = extractModelsMentioned(recentUserText);
  }

  const missingModels = mentionedModels.filter(
    (m) => !availableModels.some((am) => am.toLowerCase() === m.toLowerCase())
  );

  let chunkSql = `
    SELECT c.id, c.document_id, c.chunk_index, c.page_number, c.section_title,
           c.vehicle_model, c.content, c.embedding_json, c.embedding_provider,
           d.original_name
    FROM chunks c
    JOIN documents d ON d.id = c.document_id
    WHERE d.status = 'indexed'
  `;
  const chunkParams = [];
  if (Array.isArray(documentIds) && documentIds.length > 0) {
    chunkSql += ` AND c.document_id IN (${documentIds.map(() => '?').join(',')})`;
    chunkParams.push(...documentIds);
  }

  const allChunks = db.prepare(chunkSql).all(...chunkParams);
  if (allChunks.length === 0) {
    return {
      indexedDocs,
      availableModels,
      mentionedModels,
      missingModels,
      chunks: [],
      maxScore: 0,
    };
  }

  const localQueryVec = computeLocalEmbedding(query);
  let externalQueryVec = null;
  let externalProvider = null;

  const hasNonLocalChunks = allChunks.some((c) => c.embedding_provider !== 'local');
  if (hasNonLocalChunks) {
    const generated = await generateEmbedding(query, db);
    if (generated.provider !== 'local') {
      externalQueryVec = generated.vector;
      externalProvider = generated.provider;
    }
  }

  const queryTokens = tokenize(query);
  const isVariantQuery = /\b(variant|variants|trim|trims|executive|excellence|knight|lounge|king|smart|premium|n10|hx\s*2|hx\s*3\+?|hx\s*5|hx\s*6|hx\s*8|hx\s*10|era|magna|sportz|asta|sx\(o\)|sx|ex\(o\)|ex|s\(o\)|e)\b/i.test(query);

  const scored = allChunks.map((row) => {
    const chunkVec = safeParseJson(row.embedding_json, []);
    let vecSim = 0;

    if (row.embedding_provider === 'local') {
      vecSim = cosineSimilarity(localQueryVec, chunkVec);
    } else if (externalQueryVec && row.embedding_provider === externalProvider) {
      vecSim = cosineSimilarity(externalQueryVec, chunkVec);
    } else {
      vecSim = cosineSimilarity(localQueryVec, computeLocalEmbedding(row.content));
    }

    const vecNorm = Math.max(0, Math.min(1, (vecSim + 0.15) / 1.15));
    const lexScore = computeLexicalScore(
      queryTokens,
      row.content,
      row.section_title,
      row.vehicle_model
    );

    let boost = 0;
    if (
      mentionedModels.some((m) => m.toLowerCase() === row.vehicle_model.toLowerCase())
    ) {
      boost += 0.12;
    }
    if (isVariantQuery && /variant|trim|executive|excellence|knight|lounge|king|smart|premium|n10|hx\s*2|hx\s*3|hx\s*5|hx\s*6|hx\s*8|hx\s*10|era|magna|sportz|asta|sx|ex/i.test(row.section_title + ' ' + row.content)) {
      boost += 0.1;
    }

    const score = Number((0.5 * vecNorm + 0.5 * lexScore + boost).toFixed(4));
    return {
      id: row.id,
      documentId: row.document_id,
      documentName: row.original_name,
      vehicleModel: row.vehicle_model,
      pageNumber: row.page_number,
      sectionTitle: row.section_title,
      content: row.content,
      score,
      lexScore,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const maxScore = scored[0]?.score || 0;

  // Balanced multi-model / multi-brochure selection
  const selectedMap = new Map();
  const addChunk = (chunk) => {
    if (!selectedMap.has(chunk.id)) {
      selectedMap.set(chunk.id, chunk);
    }
  };

  const targetModels =
    mentionedModels.length > 0
      ? mentionedModels.filter((m) =>
          availableModels.some((am) => am.toLowerCase() === m.toLowerCase())
        )
      : availableModels;

  if (targetModels.length > 1) {
    const perModelLimit = Math.max(3, Math.floor(topK / targetModels.length));
    for (const model of targetModels) {
      const modelChunks = scored
        .filter((c) => c.vehicleModel.toLowerCase() === model.toLowerCase())
        .slice(0, perModelLimit);
      modelChunks.forEach(addChunk);
    }
  }

  for (const chunk of scored) {
    if (selectedMap.size >= topK) break;
    addChunk(chunk);
  }

  const finalChunks = Array.from(selectedMap.values()).sort((a, b) => b.score - a.score);

  return {
    indexedDocs,
    availableModels,
    mentionedModels,
    missingModels,
    chunks: finalChunks,
    maxScore,
  };
}

const SYSTEM_PROMPT = `You are an expert Hyundai Automotive Consultant powered by Retrieval-Augmented Generation (RAG).
Your role is to assist customers and dealership specialists by explaining specifications, distinguishing variants, comparing Hyundai vehicles, and recommending suitable models based on customer requirements.

STRICT GROUNDING RULES (CRITICAL):
1. Answer ONLY using facts explicitly present in the <RETRIEVED_BROCHURE_CHUNKS> provided below.
2. NEVER invent, guess, or rely on outside memory for specifications, prices, variants, dimensions, horsepower, mileage, or features not shown in the retrieved chunks.
3. If the uploaded brochures do not contain enough information to answer a question (or if a requested vehicle model/brochure is missing), explicitly state what is missing and why you cannot verify it from the brochures.
4. Cite sources inline using the exact format [Document Name, p. PageNumber], e.g. [Hyundai_CRETA_Electric_Brochure.pdf, p. 3].

RESPONSE FORMATTING:
- Use clear, structured Markdown.
- When comparing vehicles (e.g., CRETA vs CRETA Electric, CRETA vs BAYON, BAYON vs i20) or comparing variants (e.g., CRETA Electric variants, BAYON HX 2 to HX 10, CRETA E to Lounge Edition), ALWAYS include a clean Markdown comparison table covering relevant dimensions (Engine / Battery & Performance, Safety & ADAS, Comfort & Practicality, Technology, Variants) — and write "Not specified in brochure" if a row value is missing for one vehicle.
- When recommending a vehicle based on customer requirements, explain the customer criteria matched, give a clear primary recommendation and alternative, and cite brochure evidence.
- Keep the tone consultative, accurate, and concise.`;

async function callGeminiChat(apiKey, model, userPrompt, history = []) {
  const contents = [];
  for (const msg of history.slice(-6)) {
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    });
  }
  contents.push({
    role: 'user',
    parts: [{ text: userPrompt }],
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents,
      generationConfig: {
        temperature: 0.15,
        maxOutputTokens: 2048,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini chat error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  if (!text) throw new Error('Gemini returned an empty response.');
  return text;
}

async function callOpenAIChat(apiKey, model, userPrompt, history = []) {
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }];
  for (const msg of history.slice(-6)) {
    messages.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    });
  }
  messages.push({ role: 'user', content: userPrompt });

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.15,
      max_tokens: 2048,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI chat error (${res.status}): ${errText}`);
  }
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('OpenAI returned an empty response.');
  return text;
}

/**
 * Categorizes retrieved lines into automotive consultant pillars strictly from chunk text.
 */
function extractStructuredModelData(chunks) {
  const byModel = new Map();

  const categorize = (sectionTitle, line) => {
    const lineLower = line.toLowerCase();
    const matchCategory = (s, checkModelOverview = true) => {
      if (checkModelOverview && /^(model:|dimensions:|wheels & tyres:|storage & brakes:|exterior styling)/i.test(s)) {
        return 'overview';
      }
      if (/\b(variants?|trims?|executive|excellence|knight|lounge|king|smart|premium|n10|hx\s*2|hx\s*3\+?|hx\s*5|hx\s*6|hx\s*8|hx\s*10|era|magna|sportz|asta|sx\(o\)|sx|ex\(o\)|ex|s\(o\)|prestige|platinum|signature)\b/.test(s)) {
        return 'variants';
      }
      if (/\b(safety|airbag|adas|smartsense|radar|abs|esc|vsm|hill|hac|hdc|tpms|epb|auto hold|brake|disc|isofix|camera|svm|bvm|blind|collision|ncap|seatbelt|global k|vess|virtual engine sound)\b/.test(s)) {
        return 'safety';
      }
      if (/\b(comfort|seat|seating|ventilated|climate|datc|sunroof|panoramic|frunk|v2l|vehicle-to-load|headrest|walk-in|reclining|legroom|boot|litres|wheelbase|suspension|ac|air purifier|ambient|leatherette|armrest|table|sunshade|electric 8-way)\b/.test(s)) {
        return 'comfort';
      }
      if (/\b(engine|turbo|diesel|petrol|battery|kwh|ipmsm|electric motor|electric powertrain|range|midc|arai|charging|ccs2|power|torque|ps|kw|bhp|nm|transmission|dct|ivt|reduction gear|automatic|manual|mileage|fuel|performance|0-100|acceleration|drive mode)\b/.test(s)) {
        return 'engine';
      }
      if (/\b(tech|technology|infotainment|touchscreen|display|panoramic display|curvilinear|ccnc|nvidia|cluster|bluelink|bose|speaker|wireless|carplay|android auto|ota|c-ota|alexa|perplexity|soundhound|navigation|dashcam|digital key|shift by wire|in-car payment|rear seat entertainment|usb)\b/.test(s)) {
        return 'technology';
      }
      return null;
    };
    return matchCategory(lineLower, true) || matchCategory(sectionTitle.toLowerCase(), false) || 'overview';
  };

  for (const chunk of chunks) {
    if (!byModel.has(chunk.vehicleModel)) {
      byModel.set(chunk.vehicleModel, {
        model: chunk.vehicleModel,
        citations: new Set(),
        overview: [],
        engine: [],
        safety: [],
        comfort: [],
        technology: [],
        variants: [],
      });
    }
    const entry = byModel.get(chunk.vehicleModel);
    const cite = `[${chunk.documentName}, p. ${chunk.pageNumber}]`;
    entry.citations.add(cite);

    const lines = chunk.content
      .split('\n')
      .map((l) => l.replace(/^[•\-*]\s*/, '').trim())
      .filter((l) => l.length > 10);

    for (const line of lines) {
      if (line.length <= 75 && /^[A-Z0-9 ,.&/\-():]+$/.test(line) && !/\d{2,}/.test(line)) continue;
      if (/official product|page \d+ of \d+/i.test(line)) continue;
      if (
        !/:/.test(line) &&
        line.length <= 65 &&
        /^(overview|dimensions|safety|comfort|technology|variants?|engines?|electric powertrain|sporty interior|platform safety|creta electric variants|creta variants|bayon variant|i20 variants)/i.test(
          line
        )
      ) {
        continue;
      }
      const cat = categorize(chunk.sectionTitle, line);
      const bucket = entry[cat];
      if (!bucket.some((item) => item.text === line)) {
        bucket.push({ text: line, cite });
      }
    }
  }

  return byModel;
}

function summarizeBucket(items, maxItems = 3) {
  if (!items || items.length === 0) return 'Not specified in retrieved brochure excerpts';
  const picked = items.slice(0, maxItems);
  return `${picked.map((i) => i.text).join('; ')} ${picked[0].cite}`;
}

function detectUnansweredTerms(query, chunks) {
  const combinedText = chunks.map((c) => c.content.toLowerCase()).join(' ');
  const specificChecks = [
    { regex: /\b(ncap|crash test|star rating)\b/i, label: 'crash test / NCAP rating' },
    { regex: /\b(on-road price|emi|insurance|tax)\b/i, label: 'on-road pricing or financing details' },
    { regex: /\b(towing capacity)\b/i, label: 'towing capacity' },
    { regex: /\b(ev range|battery capacity|kwh|charging time)\b/i, label: 'EV battery/range specifications' },
    { regex: /\b(4wd|4x4|awd|all[- ]wheel drive)\b/i, label: 'AWD/4x4 drivetrain availability' },
    { regex: /\b(ex-showroom|price|pricing|cost|lakh|inr|rs\.)\b/i, label: 'vehicle pricing' },
  ];

  const missing = [];
  for (const check of specificChecks) {
    if (check.regex.test(query) && !check.regex.test(combinedText)) {
      missing.push(check.label);
    }
  }
  return missing;
}

function buildGroundedLocalResponse(query, retrieval) {
  const { indexedDocs, availableModels, missingModels, chunks, maxScore } = retrieval;

  if (indexedDocs.length === 0) {
    return (
      `### No Brochures Indexed Yet\n\n` +
      `I cannot answer vehicle questions yet because **no Hyundai PDF brochures** have been uploaded and indexed.\n\n` +
      `Please go to **Document Management** to upload Hyundai PDF brochures (or click **Load Sample Hyundai Brochures**) and I will automatically index them for grounded consultation.`
    );
  }

  if (missingModels.length > 0 && chunks.length === 0) {
    return (
      `### Information Not Available in Uploaded Brochures\n\n` +
      `The uploaded brochures do not include documentation for **${missingModels.join(', ')}**.\n\n` +
      `Currently indexed models: **${availableModels.join(', ')}**.\n\n` +
      `Please upload the relevant PDF brochure in **Document Management** so I can answer without inventing specifications.`
    );
  }

  const queryTokens = tokenize(query);
  const anyLexicalHit = chunks.some((c) => c.lexScore > 0.08);
  if (chunks.length === 0 || (maxScore < 0.18 && !anyLexicalHit)) {
    return (
      `### Insufficient Brochure Evidence\n\n` +
      `The currently uploaded brochures (**${availableModels.join(', ')}**) do not contain relevant information to support an answer to your question: *"${query}"*.\n\n` +
      `To maintain strict accuracy, I do not invent specifications outside the indexed PDF brochures. Try asking about engine specs, variants, safety, comfort, technology, or comparisons for the indexed models, or upload additional Hyundai brochures.`
    );
  }

  const structured = extractStructuredModelData(chunks);
  const modelsPresent = Array.from(structured.keys());
  const isCompare = /\b(compare|comparison|vs|versus|difference|differences|between|better)\b/i.test(query);
  const isVariantQuery = /\b(variant|variants|trim|trims)\b/i.test(query);
  const isRecommend = /\b(recommend|suggestion|suggest|choose|choosing|which one|should i buy|suit|family|city|highway|commute|budget|requirement)\b/i.test(query);

  const parts = [];

  if (missingModels.length > 0) {
    parts.push(
      `> **Brochure Coverage Notice:** No indexed brochure was found for **${missingModels.join(', ')}**. Below is the grounded analysis strictly for the available indexed model(s): **${modelsPresent.join(', ')}**.`
    );
  }

  const missingAttrs = detectUnansweredTerms(query, chunks);
  if (missingAttrs.length > 0) {
    parts.push(
      `> **Not Specified in Brochures:** The uploaded brochures do not state **${missingAttrs.join(', ')}**. Those details are omitted rather than assumed.`
    );
  }

  // Case 1: Variant comparison for a single model (e.g., Alcazar variants)
  if (isVariantQuery && modelsPresent.length === 1) {
    const modelData = structured.get(modelsPresent[0]);
    parts.push(`### ${modelData.model} — Variant Breakdown & Comparison`);
    if (modelData.variants.length > 0) {
      parts.push(`| Variant / Trim Detail | Source Reference |\n| :--- | :--- |`);
      for (const v of modelData.variants.slice(0, 8)) {
        parts.push(`| ${v.text.replace(/\|/g, '/')} | ${v.cite} |`);
      }
    } else {
      parts.push(`The retrieved brochure excerpts for **${modelData.model}** do not list a detailed trim-by-trim breakdown.`);
    }

    if (modelData.engine.length > 0 || modelData.safety.length > 0 || modelData.comfort.length > 0) {
      parts.push(`\n#### Supporting Model Specifications`);
      if (modelData.engine.length > 0) parts.push(`- **Engine & Performance:** ${summarizeBucket(modelData.engine, 2)}`);
      if (modelData.safety.length > 0) parts.push(`- **Safety:** ${summarizeBucket(modelData.safety, 2)}`);
      if (modelData.comfort.length > 0) parts.push(`- **Comfort:** ${summarizeBucket(modelData.comfort, 2)}`);
      if (modelData.technology.length > 0) parts.push(`- **Technology:** ${summarizeBucket(modelData.technology, 2)}`);
    }
  }
  // Case 2: Multi-model comparison or recommendation (e.g., Alcazar vs Creta, i20 vs Aura)
  else if ((isCompare || isRecommend) && modelsPresent.length >= 2) {
    const compared = modelsPresent.slice(0, 3).map((m) => structured.get(m));
    parts.push(`### ${compared.map((c) => c.model).join(' vs ')} — Consultant Comparison`);

    const header = `| Category | ${compared.map((c) => c.model).join(' | ')} |`;
    const sep = `| :--- | ${compared.map(() => ':---').join(' | ')} |`;
    const rows = [
      `| **Engine & Performance** | ${compared.map((c) => summarizeBucket(c.engine, 2).replace(/\|/g, '/')).join(' | ')} |`,
      `| **Safety & ADAS** | ${compared.map((c) => summarizeBucket(c.safety, 2).replace(/\|/g, '/')).join(' | ')} |`,
      `| **Comfort & Space** | ${compared.map((c) => summarizeBucket(c.comfort, 2).replace(/\|/g, '/')).join(' | ')} |`,
      `| **Technology** | ${compared.map((c) => summarizeBucket(c.technology, 2).replace(/\|/g, '/')).join(' | ')} |`,
      `| **Variants / Trims** | ${compared.map((c) => summarizeBucket(c.variants, 2).replace(/\|/g, '/')).join(' | ')} |`,
    ];
    parts.push([header, sep, ...rows].join('\n'));

    parts.push(`\n#### Consultant Guidance & Recommendation`);
    for (const c of compared) {
      const highlight = c.overview[0] || c.comfort[0] || c.engine[0];
      if (highlight) {
        parts.push(`- **Choose ${c.model} if:** ${highlight.text} ${highlight.cite}`);
      }
    }
  }
  // Case 3: Feature list, specification Q&A, or general single/multi-model recommendation
  else {
    for (const modelName of modelsPresent) {
      const data = structured.get(modelName);
      parts.push(`### ${data.model} — Brochure Highlights & Specifications`);

      const sections = [
        ['Overview & Positioning', data.overview],
        ['Engine & Performance', data.engine],
        ['Safety & Driver Assistance', data.safety],
        ['Comfort & Convenience', data.comfort],
        ['Technology & Infotainment', data.technology],
        ['Variants & Trims', data.variants],
      ];

      let addedSection = false;
      for (const [label, items] of sections) {
        if (items.length > 0) {
          addedSection = true;
          parts.push(`**${label}**`);
          for (const item of items.slice(0, 4)) {
            parts.push(`- ${item.text} ${item.cite}`);
          }
        }
      }

      if (!addedSection) {
        parts.push(`No detailed specifications were extracted for ${data.model} from the matching brochure pages.`);
      }
    }
  }

  // Unique source list footer
  const uniqueSources = new Map();
  for (const c of chunks) {
    const key = `${c.documentName}#${c.pageNumber}`;
    if (!uniqueSources.has(key)) {
      uniqueSources.set(key, `- **${c.documentName}** (${c.vehicleModel}, Page ${c.pageNumber} — *${c.sectionTitle}*)`);
    }
  }
  parts.push(`\n#### Source References\n${Array.from(uniqueSources.values()).join('\n')}`);

  if (queryTokens.length === 0) {
    parts.push(`\n*Tip: Share your seating, powertrain, safety, or budget priorities for a tailored recommendation.*`);
  }

  return parts.join('\n\n');
}

export async function generateConsultantReply(db, query, options = {}) {
  const { documentIds = null, history = [] } = options;
  const retrieval = await retrieveRelevantChunks(db, query, {
    documentIds,
    history,
    topK: 12,
  });

  const providerConfig = getActiveProviderConfig(db);
  let replyText = '';
  let usedProvider = 'local';

  const canCallLLM =
    providerConfig.provider !== 'local' &&
    retrieval.chunks.length > 0 &&
    retrieval.maxScore >= 0.14;

  if (canCallLLM) {
    const contextBlock = retrieval.chunks
      .map(
        (c, idx) =>
          `[SOURCE ${idx + 1}: ${c.documentName} | Model: ${c.vehicleModel} | Page ${c.pageNumber} | Section: ${c.sectionTitle}]\n${c.content}`
      )
      .join('\n\n---\n\n');

    const missingNote =
      retrieval.missingModels.length > 0
        ? `\nNOTE: No indexed brochure exists for: ${retrieval.missingModels.join(', ')}. Explicitly inform the user that those brochures are not uploaded and do NOT invent specs for them.`
        : '';

    const augmentedPrompt = `<INDEXED_MODELS>
${retrieval.availableModels.join(', ')}
</INDEXED_MODELS>
${missingNote}

<RETRIEVED_BROCHURE_CHUNKS>
${contextBlock}
</RETRIEVED_BROCHURE_CHUNKS>

CUSTOMER / USER QUESTION:
${query}`;

    try {
      if (providerConfig.provider === 'gemini') {
        replyText = await callGeminiChat(
          providerConfig.apiKey,
          providerConfig.chatModel,
          augmentedPrompt,
          history
        );
        usedProvider = `gemini:${providerConfig.chatModel}`;
      } else if (providerConfig.provider === 'openai') {
        replyText = await callOpenAIChat(
          providerConfig.apiKey,
          providerConfig.chatModel,
          augmentedPrompt,
          history
        );
        usedProvider = `openai:${providerConfig.chatModel}`;
      }
    } catch (err) {
      console.warn('External LLM call failed, using local grounded consultant:', err.message);
      replyText = '';
    }
  }

  if (!replyText) {
    replyText = buildGroundedLocalResponse(query, retrieval);
    usedProvider = 'local-grounded-consultant';
  }

  const sources = retrieval.chunks.map((c) => ({
    chunkId: c.id,
    documentId: c.documentId,
    documentName: c.documentName,
    vehicleModel: c.vehicleModel,
    pageNumber: c.pageNumber,
    sectionTitle: c.sectionTitle,
    excerpt: c.content,
    score: c.score,
  }));

  return {
    content: replyText,
    sources,
    metadata: {
      provider: usedProvider,
      availableModels: retrieval.availableModels,
      missingModels: retrieval.missingModels,
      chunkCount: retrieval.chunks.length,
    },
  };
}
