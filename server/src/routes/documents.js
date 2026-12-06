import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { config } from '../config.js';
import { generateAllSampleBrochures } from '../scripts/generateSampleBrochures.js';
import { requireAuth } from '../services/authService.js';
import {
  createAndProcessDocument,
  deleteDocumentRecord,
  processAndIndexDocument,
} from '../services/documentService.js';

fs.mkdirSync(config.uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(config.uploadsDir, { recursive: true });
    cb(null, config.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 60);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.pdf`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      cb(new Error('Only PDF brochure files (.pdf) are supported.'));
      return;
    }
    cb(null, true);
  },
});

export function createDocumentsRouter(db) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (_req, res) => {
    const documents = db
      .prepare(`
        SELECT d.id, d.user_id, d.filename, d.original_name, d.vehicle_model,
               d.file_size, d.page_count, d.chunk_count, d.status, d.error_message,
               d.created_at, d.updated_at, u.name AS uploaded_by
        FROM documents d
        LEFT JOIN users u ON u.id = d.user_id
        ORDER BY d.created_at DESC, d.id DESC
      `)
      .all();

    return res.json({ documents });
  });

  router.post('/upload', (req, res) => {
    upload.array('files', 10)(req, res, async (err) => {
      if (err) {
        return res.status(400).json({ error: err.message || 'File upload failed.' });
      }

      const files = req.files || [];
      if (files.length === 0) {
        return res.status(400).json({ error: 'Please select at least one PDF file to upload.' });
      }

      const requestedModel = String(req.body?.vehicleModel || 'Auto-detect').trim();
      const createdDocs = [];

      for (const file of files) {
        const doc = await createAndProcessDocument(db, {
          userId: req.user.id,
          filename: file.filename,
          originalName: file.originalname,
          vehicleModel: requestedModel,
          filePath: file.path,
          fileSize: file.size,
          awaitProcessing: false,
        });
        createdDocs.push(doc);
      }

      return res.status(202).json({
        message: `${createdDocs.length} brochure(s) uploaded and queued for indexing.`,
        documents: createdDocs,
      });
    });
  });

  router.post('/seed-samples', async (req, res) => {
    try {
      const sampleFiles = await generateAllSampleBrochures(config.sampleBrochuresDir);
      const imported = [];
      const skipped = [];

      for (const sample of sampleFiles) {
        const existing = db
          .prepare('SELECT id FROM documents WHERE original_name = ?')
          .get(sample.filename);
        if (existing) {
          skipped.push(sample.filename);
          continue;
        }

        const uniqueFilename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${sample.filename}`;
        const destPath = path.join(config.uploadsDir, uniqueFilename);
        await fsPromises.copyFile(sample.filePath, destPath);

        const doc = await createAndProcessDocument(db, {
          userId: req.user.id,
          filename: uniqueFilename,
          originalName: sample.filename,
          vehicleModel: sample.model,
          filePath: destPath,
          fileSize: sample.fileSize,
          awaitProcessing: true,
        });
        imported.push(doc);
      }

      return res.json({
        message:
          imported.length > 0
            ? `Imported and indexed ${imported.length} sample Hyundai brochure(s).`
            : 'All sample Hyundai brochures are already loaded.',
        imported,
        skipped,
      });
    } catch (err) {
      console.error('Failed to seed sample brochures:', err);
      return res.status(500).json({ error: 'Failed to load sample Hyundai brochures.' });
    }
  });

  router.get('/:id', (req, res) => {
    const id = Number(req.params.id);
    const doc = db
      .prepare(`
        SELECT id, user_id, filename, original_name, vehicle_model, file_size,
               page_count, chunk_count, status, error_message, created_at, updated_at
        FROM documents WHERE id = ?
      `)
      .get(id);

    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const chunks = db
      .prepare(`
        SELECT id, chunk_index, page_number, section_title, vehicle_model, content, token_count, embedding_provider
        FROM chunks
        WHERE document_id = ?
        ORDER BY chunk_index ASC
      `)
      .all(id);

    return res.json({ document: doc, chunks });
  });

  router.get('/:id/file', (req, res) => {
    const id = Number(req.params.id);
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
    if (!doc || !fs.existsSync(doc.file_path)) {
      return res.status(404).json({ error: 'PDF file not found.' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${doc.original_name}"`);
    return res.sendFile(path.resolve(doc.file_path));
  });

  router.post('/:id/reindex', async (req, res) => {
    const id = Number(req.params.id);
    const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
    if (!doc) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    const updated = await processAndIndexDocument(db, id);
    return res.json({ document: updated });
  });

  router.delete('/:id', async (req, res) => {
    const id = Number(req.params.id);
    const deleted = await deleteDocumentRecord(db, id);
    if (!deleted) {
      return res.status(404).json({ error: 'Document not found.' });
    }
    return res.json({ success: true });
  });

  return router;
}
