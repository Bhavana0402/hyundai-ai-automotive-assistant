import { config } from '../config.js';
import { getSetting } from '../db.js';

const LOCAL_DIM = 384;

function hashToken(token, seed = 0) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < token.length; i += 1) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function normalizeVector(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i += 1) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

/**
 * Deterministic 384-dim local semantic vectorizer combining unigrams, bigrams,
 * and character trigrams via feature hashing. Works completely offline.
 */
export function computeLocalEmbedding(text) {
  const vec = new Array(LOCAL_DIM).fill(0);
  const normalized = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.\-/+\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return vec;
  const tokens = normalized.split(' ').filter(Boolean);

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const idx1 = hashToken(tok, 17) % LOCAL_DIM;
    const sign1 = (hashToken(tok, 31) & 1) === 0 ? 1 : -1;
    vec[idx1] += sign1 * 1.5;

    if (i + 1 < tokens.length) {
      const bigram = `${tok}_${tokens[i + 1]}`;
      const idx2 = hashToken(bigram, 53) % LOCAL_DIM;
      const sign2 = (hashToken(bigram, 79) & 1) === 0 ? 1 : -1;
      vec[idx2] += sign2 * 1.25;
    }

    if (tok.length >= 4) {
      for (let j = 0; j <= tok.length - 3; j += 1) {
        const tri = tok.slice(j, j + 3);
        const idx3 = hashToken(tri, 101) % LOCAL_DIM;
        const sign3 = (hashToken(tri, 131) & 1) === 0 ? 1 : -1;
        vec[idx3] += sign3 * 0.45;
      }
    }
  }

  return normalizeVector(vec);
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function getActiveProviderConfig(db) {
  const geminiKey = (db ? getSetting(db, 'gemini_api_key', '') : '') || config.geminiApiKey;
  const openaiKey = (db ? getSetting(db, 'openai_api_key', '') : '') || config.openaiApiKey;

  if (geminiKey) {
    return {
      provider: 'gemini',
      apiKey: geminiKey,
      chatModel: config.geminiChatModel,
      embedModel: config.geminiEmbedModel,
    };
  }
  if (openaiKey) {
    return {
      provider: 'openai',
      apiKey: openaiKey,
      chatModel: config.openaiChatModel,
      embedModel: config.openaiEmbedModel,
    };
  }
  return {
    provider: 'local',
    apiKey: '',
    chatModel: 'grounded-local-consultant',
    embedModel: 'local-hybrid-384',
  };
}

async function fetchGeminiEmbedding(text, apiKey, model) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: `models/${model}`,
      content: { parts: [{ text }] },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini embedding failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return normalizeVector(data.embedding.values);
}

async function fetchOpenAIEmbedding(text, apiKey, model) {
  const res = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      input: text,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI embedding failed (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return normalizeVector(data.data[0].embedding);
}

export async function generateEmbedding(text, db = null, forceProvider = null) {
  const active = getActiveProviderConfig(db);
  const provider = forceProvider || active.provider;

  if (provider === 'gemini' && active.apiKey) {
    try {
      const vector = await fetchGeminiEmbedding(text, active.apiKey, active.embedModel);
      return { vector, provider: 'gemini' };
    } catch (err) {
      console.warn('Falling back to local embedding:', err.message);
    }
  }

  if (provider === 'openai' && active.apiKey) {
    try {
      const vector = await fetchOpenAIEmbedding(text, active.apiKey, active.embedModel);
      return { vector, provider: 'openai' };
    } catch (err) {
      console.warn('Falling back to local embedding:', err.message);
    }
  }

  return {
    vector: computeLocalEmbedding(text),
    provider: 'local',
  };
}
