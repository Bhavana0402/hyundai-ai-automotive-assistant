import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { getDb } from './db.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createDocumentsRouter } from './routes/documents.js';
import { createSettingsRouter } from './routes/settings.js';
import { ensureDemoUser } from './services/authService.js';

export function createApp(customDb = null) {
  const db = customDb || getDb();
  ensureDemoUser(db);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Hyundai AI Automotive Consultant' });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/documents', createDocumentsRouter(db));
  app.use('/api/chat', createChatRouter(db));
  app.use('/api/settings', createSettingsRouter(db));

  // Serve built React frontend in production if present
  if (fs.existsSync(config.clientDistDir)) {
    app.use(express.static(config.clientDistDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(config.clientDistDir, 'index.html'));
    });
  }

  return app;
}
