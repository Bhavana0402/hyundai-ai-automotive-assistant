import { Router } from 'express';
import { requireAuth } from '../services/authService.js';
import { generateConsultantReply } from '../services/ragService.js';

function safeParseJson(str, fallback) {
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function createChatRouter(db) {
  const router = Router();
  router.use(requireAuth);

  router.get('/conversations', (req, res) => {
    const conversations = db
      .prepare(`
        SELECT c.id, c.title, c.created_at, c.updated_at,
               (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
        FROM conversations c
        WHERE c.user_id = ?
        ORDER BY c.updated_at DESC, c.id DESC
      `)
      .all(req.user.id);

    return res.json({ conversations });
  });

  router.post('/conversations', (req, res) => {
    const title = String(req.body?.title || 'New Consultation').trim().slice(0, 120);
    const result = db
      .prepare('INSERT INTO conversations (user_id, title) VALUES (?, ?)')
      .run(req.user.id, title || 'New Consultation');

    const conversation = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    return res.status(201).json({ conversation });
  });

  router.get('/conversations/:id/messages', (req, res) => {
    const id = Number(req.params.id);
    const conv = db
      .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ? AND user_id = ?')
      .get(id, req.user.id);

    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const rows = db
      .prepare(`
        SELECT id, conversation_id, role, content, sources_json, metadata_json, created_at
        FROM messages
        WHERE conversation_id = ?
        ORDER BY id ASC
      `)
      .all(id);

    const messages = rows.map((r) => ({
      id: r.id,
      conversationId: r.conversation_id,
      role: r.role,
      content: r.content,
      sources: safeParseJson(r.sources_json, []),
      metadata: safeParseJson(r.metadata_json, {}),
      createdAt: r.created_at,
    }));

    return res.json({ conversation: conv, messages });
  });

  router.delete('/conversations/:id', (req, res) => {
    const id = Number(req.params.id);
    const result = db
      .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
      .run(id, req.user.id);

    if (result.changes === 0) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    return res.json({ success: true });
  });

  router.post('/ask', async (req, res) => {
    try {
      const { conversationId, message, documentIds } = req.body || {};
      const query = String(message || '').trim();
      if (!query) {
        return res.status(400).json({ error: 'Please enter a question for the Hyundai Consultant.' });
      }

      let convId = conversationId ? Number(conversationId) : null;
      let conv = null;

      if (convId) {
        conv = db
          .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
          .get(convId, req.user.id);
        if (!conv) {
          return res.status(404).json({ error: 'Conversation not found.' });
        }
      } else {
        const autoTitle = query.length > 52 ? `${query.slice(0, 52)}...` : query;
        const created = db
          .prepare('INSERT INTO conversations (user_id, title) VALUES (?, ?)')
          .run(req.user.id, autoTitle);
        convId = Number(created.lastInsertRowid);
        conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
      }

      const priorMessages = db
        .prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id ASC')
        .all(convId);

      const userMsgInsert = db
        .prepare('INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)')
        .run(convId, 'user', query);

      if (priorMessages.length === 0 && conv.title === 'New Consultation') {
        const autoTitle = query.length > 52 ? `${query.slice(0, 52)}...` : query;
        db.prepare('UPDATE conversations SET title = ? WHERE id = ?').run(autoTitle, convId);
      }

      const validDocIds = Array.isArray(documentIds)
        ? documentIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
        : null;

      const ragResult = await generateConsultantReply(db, query, {
        documentIds: validDocIds,
        history: priorMessages,
      });

      const assistantInsert = db
        .prepare(`
          INSERT INTO messages (conversation_id, role, content, sources_json, metadata_json)
          VALUES (?, 'assistant', ?, ?, ?)
        `)
        .run(
          convId,
          ragResult.content,
          JSON.stringify(ragResult.sources),
          JSON.stringify(ragResult.metadata)
        );

      db.prepare(`UPDATE conversations SET updated_at = datetime('now') WHERE id = ?`).run(convId);

      const updatedConv = db
        .prepare('SELECT id, title, created_at, updated_at FROM conversations WHERE id = ?')
        .get(convId);

      return res.json({
        conversation: updatedConv,
        userMessage: {
          id: Number(userMsgInsert.lastInsertRowid),
          conversationId: convId,
          role: 'user',
          content: query,
          sources: [],
          metadata: {},
        },
        assistantMessage: {
          id: Number(assistantInsert.lastInsertRowid),
          conversationId: convId,
          role: 'assistant',
          content: ragResult.content,
          sources: ragResult.sources,
          metadata: ragResult.metadata,
        },
      });
    } catch (err) {
      console.error('Chat /ask error:', err);
      return res.status(500).json({ error: 'Failed to generate assistant response.' });
    }
  });

  return router;
}
