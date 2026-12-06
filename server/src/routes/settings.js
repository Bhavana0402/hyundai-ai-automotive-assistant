import { Router } from 'express';
import { getSetting, setSetting } from '../db.js';
import { requireAuth } from '../services/authService.js';
import { getActiveProviderConfig } from '../services/embeddingService.js';

export function createSettingsRouter(db) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (_req, res) => {
    const active = getActiveProviderConfig(db);
    const hasGemini = Boolean(getSetting(db, 'gemini_api_key', '') || process.env.GEMINI_API_KEY);
    const hasOpenai = Boolean(getSetting(db, 'openai_api_key', '') || process.env.OPENAI_API_KEY);

    return res.json({
      activeProvider: active.provider,
      chatModel: active.chatModel,
      embedModel: active.embedModel,
      hasGeminiKey: hasGemini,
      hasOpenaiKey: hasOpenai,
    });
  });

  router.put('/', (req, res) => {
    const { geminiApiKey, openaiApiKey } = req.body || {};

    if (typeof geminiApiKey === 'string') {
      setSetting(db, 'gemini_api_key', geminiApiKey.trim());
    }
    if (typeof openaiApiKey === 'string') {
      setSetting(db, 'openai_api_key', openaiApiKey.trim());
    }

    const active = getActiveProviderConfig(db);
    return res.json({
      activeProvider: active.provider,
      chatModel: active.chatModel,
      embedModel: active.embedModel,
      hasGeminiKey: Boolean(getSetting(db, 'gemini_api_key', '') || process.env.GEMINI_API_KEY),
      hasOpenaiKey: Boolean(getSetting(db, 'openai_api_key', '') || process.env.OPENAI_API_KEY),
    });
  });

  return router;
}
