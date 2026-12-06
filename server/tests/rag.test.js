import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { getDb } from '../src/db.js';
import { generateAllSampleBrochures } from '../src/scripts/generateSampleBrochures.js';
import { createAndProcessDocument } from '../src/services/documentService.js';
import { generateConsultantReply } from '../src/services/ragService.js';

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

test('Auth, PDF RAG indexing, and Hyundai Consultant capabilities', async (t) => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hyundai-rag-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  const db = getDb(dbPath);
  const app = createApp(db);
  const { server, baseUrl } = await startTestServer(app);

  t.after(async () => {
    await new Promise((res) => server.close(res));
    db.close();
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  // 1. Unauthenticated request is rejected
  const unauthRes = await fetch(`${baseUrl}/api/documents`);
  assert.equal(unauthRes.status, 401);

  // 2. Register & login
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'tester@hyundai.demo',
      name: 'Test Specialist',
      password: 'Password123',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  assert.ok(regData.token);
  assert.equal(regData.user.email, 'tester@hyundai.demo');

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'tester@hyundai.demo',
      password: 'Password123',
    }),
  });
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();

  // 3. Generate & index real sample PDF brochures
  const brochureDir = path.join(tempDir, 'brochures');
  const samples = await generateAllSampleBrochures(brochureDir);
  assert.equal(samples.length, 4);

  for (const s of samples) {
    const doc = await createAndProcessDocument(db, {
      userId: regData.user.id,
      filename: s.filename,
      originalName: s.filename,
      vehicleModel: s.model,
      filePath: s.filePath,
      fileSize: s.fileSize,
      awaitProcessing: true,
    });
    assert.equal(doc.status, 'indexed');
    assert.ok(doc.chunk_count >= 2, `Expected chunks for ${s.filename}`);
  }

  // 4. Documents endpoint shows all 4 indexed documents
  const docsRes = await fetch(`${baseUrl}/api/documents`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(docsRes.status, 200);
  const docsPayload = await docsRes.json();
  assert.equal(docsPayload.documents.length, 4);

  // 5. RAG capability checks
  const alcazarFeatures = await generateConsultantReply(
    db,
    'List the key safety, comfort, and technology features of the Hyundai Alcazar.'
  );
  assert.match(alcazarFeatures.content, /Alcazar/i);
  assert.match(alcazarFeatures.content, /Panoramic Sunroof|ADAS|Bluelink|10\.25/i);
  assert.ok(alcazarFeatures.sources.length > 0);

  const alcazarVsCreta = await generateConsultantReply(
    db,
    'Compare the Hyundai Alcazar and Hyundai Creta across engine, seating, safety, and comfort.'
  );
  assert.match(alcazarVsCreta.content, /Alcazar/i);
  assert.match(alcazarVsCreta.content, /Creta/i);
  assert.match(alcazarVsCreta.content, /\|.*Category.*\|/i);

  const alcazarVariants = await generateConsultantReply(
    db,
    'Compare across Hyundai Alcazar variants Executive, Prestige, Platinum, and Signature.'
  );
  assert.match(alcazarVariants.content, /Executive/i);
  assert.match(alcazarVariants.content, /Signature/i);

  const i20VsAura = await generateConsultantReply(
    db,
    'Should I choose the Hyundai i20 or Hyundai Aura for city commuting and family luggage?'
  );
  assert.match(i20VsAura.content, /i20/i);
  assert.match(i20VsAura.content, /Aura/i);

  // 6. Strict grounding check for missing model
  const missingModel = await generateConsultantReply(
    db,
    'What is the battery range of the Hyundai Ioniq 5?'
  );
  assert.match(missingModel.content, /Ioniq 5/i);
  assert.match(missingModel.content, /do not|no indexed brochure|not available/i);

  // 7. Chat API end-to-end
  const chatRes = await fetch(`${baseUrl}/api/chat/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      message: 'Compare Hyundai Alcazar and Creta engine specifications.',
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatData = await chatRes.json();
  assert.ok(chatData.conversation.id);
  assert.ok(chatData.assistantMessage.sources.length > 0);
});
