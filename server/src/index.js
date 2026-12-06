import { config } from './config.js';
import { createApp } from './app.js';
import { getDb } from './db.js';
import { ensureSampleBrochuresSeeded } from './services/documentService.js';

const app = createApp();

try {
  const { imported } = await ensureSampleBrochuresSeeded(getDb());
  if (imported.length > 0) {
    console.log(`Auto-seeded ${imported.length} sample Hyundai brochure(s) on startup.`);
  }
} catch (err) {
  console.error('Startup sample brochure auto-seed warning:', err);
}

app.listen(config.port, () => {
  console.log(`Hyundai AI Automotive Assistant running on http://localhost:${config.port}`);
});
