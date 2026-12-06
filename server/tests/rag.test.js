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
  assert.equal(samples.length, 5);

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

  // 4. Documents endpoint shows all 5 indexed documents
  const docsRes = await fetch(`${baseUrl}/api/documents`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(docsRes.status, 200);
  const docsPayload = await docsRes.json();
  assert.equal(docsPayload.documents.length, 5);

  // 5. RAG capability checks across CRETA Electric, CRETA N Line, CRETA, BAYON, i20
  const cretaElectric = await generateConsultantReply(
    db,
    'Provide a feature list for the Hyundai CRETA Electric covering battery packs, range, V2L, safety, and technology.'
  );
  assert.match(cretaElectric.content, /CRETA Electric/i);
  assert.match(cretaElectric.content, /42 kWh|51\.4 kWh|510 km|V2L|ADAS/i);
  assert.ok(cretaElectric.sources.length > 0);

  const cretaVsElectric = await generateConsultantReply(
    db,
    'Compare the Hyundai CRETA and Hyundai CRETA Electric across powertrain, safety, comfort, and technology.'
  );
  assert.match(cretaVsElectric.content, /Hyundai CRETA Electric/i);
  assert.match(cretaVsElectric.content, /Hyundai CRETA/i);
  assert.match(cretaVsElectric.content, /\|.*Category.*\|/i);

  const cretaVsNLine = await generateConsultantReply(
    db,
    'Compare the Hyundai CRETA and Hyundai CRETA N Line across engine specifications, performance, and trims.'
  );
  assert.match(cretaVsNLine.content, /CRETA N Line/i);
  assert.match(cretaVsNLine.content, /Turbo GDi|160 PS|N10/i);

  const bayonVariants = await generateConsultantReply(
    db,
    'Compare across Hyundai BAYON variants HX 2, HX 3, HX 5, HX 6, HX 8, and HX 10.'
  );
  assert.match(bayonVariants.content, /BAYON/i);
  assert.match(bayonVariants.content, /HX 2|HX 8|HX 10/i);

  const bayonVsI20 = await generateConsultantReply(
    db,
    'Should I choose the Hyundai BAYON or Hyundai i20 for city commuting and family luggage?'
  );
  assert.match(bayonVsI20.content, /BAYON/i);
  assert.match(bayonVsI20.content, /i20/i);

  // 6. Strict grounding check for missing model
  const missingModel = await generateConsultantReply(
    db,
    'What are the engine specifications of the Hyundai Tucson?'
  );
  assert.match(missingModel.content, /Tucson/i);
  assert.match(missingModel.content, /do not|no indexed brochure|not available/i);

  // 7. Chat API end-to-end
  const chatRes = await fetch(`${baseUrl}/api/chat/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      message: 'Compare Hyundai CRETA and Hyundai CRETA Electric specifications.',
    }),
  });
  assert.equal(chatRes.status, 200);
  const chatData = await chatRes.json();
  assert.ok(chatData.conversation.id);
  assert.ok(chatData.assistantMessage.sources.length > 0);
});
