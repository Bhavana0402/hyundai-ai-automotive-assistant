import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { generateEmbedding } from './embeddingService.js';
import { chunkPages, detectVehicleModel, extractPdfPages } from './pdfService.js';

export async function processAndIndexDocument(db, documentId) {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
  if (!doc) return null;

  try {
    db.prepare(
      `UPDATE documents SET status = 'processing', error_message = NULL, updated_at = datetime('now') WHERE id = ?`
    ).run(documentId);

    const extracted = await extractPdfPages(doc.file_path);
    if (!extracted.pages.length) {
      throw new Error('No extractable text found in PDF. Ensure this is a text-based PDF brochure.');
    }

    const resolvedModel =
      !doc.vehicle_model || doc.vehicle_model === 'Auto-detect'
        ? detectVehicleModel(extracted.fullText, doc.original_name)
        : doc.vehicle_model;

    const chunks = chunkPages(extracted.pages, resolvedModel);
    if (!chunks.length) {
      throw new Error('Could not generate text chunks from PDF content.');
    }

    const embeddedChunks = [];
    for (const chunk of chunks) {
      const { vector, provider } = await generateEmbedding(
        `${resolvedModel} | ${chunk.sectionTitle}\n${chunk.content}`,
        db
      );
      embeddedChunks.push({
        ...chunk,
        embeddingJson: JSON.stringify(vector),
        embeddingProvider: provider,
      });
    }

    db.exec('BEGIN;');
    try {
      db.prepare('DELETE FROM chunks WHERE document_id = ?').run(documentId);
      const insertChunk = db.prepare(`
        INSERT INTO chunks (
          document_id, chunk_index, page_number, section_title, vehicle_model,
          content, token_count, embedding_json, embedding_provider
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const c of embeddedChunks) {
        insertChunk.run(
          documentId,
          c.chunkIndex,
          c.pageNumber,
          c.sectionTitle,
          c.vehicleModel,
          c.content,
          c.tokenCount,
          c.embeddingJson,
          c.embeddingProvider
        );
      }

      db.prepare(`
        UPDATE documents
        SET vehicle_model = ?,
            page_count = ?,
            chunk_count = ?,
            status = 'indexed',
            error_message = NULL,
            updated_at = datetime('now')
        WHERE id = ?
      `).run(resolvedModel, extracted.numPages, embeddedChunks.length, documentId);

      db.exec('COMMIT;');
    } catch (txErr) {
      db.exec('ROLLBACK;');
      throw txErr;
    }

    return db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
  } catch (err) {
    db.prepare(`
      UPDATE documents
      SET status = 'failed',
          error_message = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(err.message || 'PDF processing failed', documentId);
    return db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
  }
}

export async function createAndProcessDocument(db, { userId, filename, originalName, vehicleModel, filePath, fileSize, awaitProcessing = false }) {
  const result = db.prepare(`
    INSERT INTO documents (
      user_id, filename, original_name, vehicle_model, file_path, file_size, status
    ) VALUES (?, ?, ?, ?, ?, ?, 'processing')
  `).run(
    userId,
    filename,
    originalName,
    vehicleModel || 'Auto-detect',
    filePath,
    fileSize || 0
  );

  const documentId = Number(result.lastInsertRowid);

  if (awaitProcessing) {
    return processAndIndexDocument(db, documentId);
  }

  // Trigger async indexing right after response is sent
  setImmediate(() => {
    processAndIndexDocument(db, documentId).catch((err) => {
      console.error(`Background indexing error for doc ${documentId}:`, err);
    });
  });

  return db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
}

export async function deleteDocumentRecord(db, documentId) {
  const doc = db.prepare('SELECT * FROM documents WHERE id = ?').get(documentId);
  if (!doc) return false;

  db.prepare('DELETE FROM documents WHERE id = ?').run(documentId);

  if (doc.file_path && doc.file_path.startsWith(config.uploadsDir)) {
    await fs.unlink(doc.file_path).catch(() => {});
  }
  return true;
}

export async function ensureUploadsDir() {
  await fs.mkdir(config.uploadsDir, { recursive: true });
}
