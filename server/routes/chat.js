import express from 'express';
import { query, one, rows, num } from '../db.js';
import { config } from '../config.js';
import { asyncH, HttpError, requireAuth, rateLimit, audit } from '../middleware.js';
import { screenPrompt, refusalMarkdown, buildSystemPrompt } from '../safety.js';
import { streamChat, aiRuntime } from '../ai.js';
import { getSetting } from '../settings.js';

const router = express.Router();
router.use(requireAuth);

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 18,
  key: 'chat',
  message: 'You are sending messages very quickly. Please wait a moment.',
});

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const sseSend = (res, payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

const dailyUsage = async (userId) => {
  const row = await one(
    `SELECT count(*)::int AS messages, coalesce(sum(tokens_in + tokens_out),0)::int AS tokens
       FROM api_usage WHERE user_id = $1 AND created_at > now() - interval '24 hours'`,
    [userId],
  );
  return { messages: num(row?.messages), tokens: num(row?.tokens) };
};

/** Validate and normalise an incoming attachment (base64 data URL). */
function normalizeAttachment(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mime = String(raw.mime || '').toLowerCase();
  if (!IMAGE_TYPES.has(mime)) {
    throw new HttpError(415, 'unsupported_file', 'Only PNG, JPEG, WEBP or GIF images are supported.');
  }
  const data = String(raw.data || '');
  const base64 = data.replace(/^data:[^;]+;base64,/, '');
  const bytes = Math.floor((base64.length * 3) / 4);
  if (!base64 || bytes > MAX_IMAGE_BYTES) {
    throw new HttpError(413, 'file_too_large', 'Images must be smaller than 2 MB.');
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64.slice(0, 200))) {
    throw new HttpError(400, 'invalid_file', 'The uploaded image data is not valid base64.');
  }
  return { kind: 'image', mime, base64, bytes };
}

async function loadMemories(userId) {
  const enabled = await getSetting(`memory_enabled:${userId}`, null);
  const settings = await one('SELECT memory_enabled FROM user_settings WHERE user_id = $1', [userId]);
  if (settings && settings.memory_enabled === false) return [];
  if (enabled === false) return [];
  return rows(
    'SELECT id, label, value FROM user_memories WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 12',
    [userId],
  );
}

async function conversationContext(conversationId, userId) {
  const history = await rows(
    `SELECT role, content, meta FROM messages
      WHERE conversation_id = $1 AND user_id = $2
      ORDER BY created_at DESC LIMIT $3`,
    [conversationId, userId, config.limits.contextMessages],
  );
  return history.reverse().map((message) => ({
    role: message.role === 'assistant' ? 'assistant' : 'user',
    content: message.content,
  }));
}

async function ensureConversation({ conversationId, userId, section, firstMessage }) {
  if (conversationId) {
    const existing = await one('SELECT * FROM conversations WHERE id = $1 AND user_id = $2', [
      conversationId,
      userId,
    ]);
    if (!existing) throw new HttpError(404, 'not_found', 'Conversation not found.');
    return existing;
  }
  const title = String(firstMessage || 'New chat').replace(/\s+/g, ' ').trim().slice(0, 70) || 'New chat';
  return one(
    `INSERT INTO conversations (user_id, title, section) VALUES ($1, $2, $3) RETURNING *`,
    [userId, title, section],
  );
}

/* ── Status ─────────────────────────────────────────────────────────── */
router.get(
  '/status',
  asyncH(async (req, res) => {
    const runtime = await aiRuntime();
    const usage = await dailyUsage(req.user.id);
    res.json({
      ...runtime,
      usage,
      limits: { dailyMessages: runtime.usageLimit, maxPromptChars: config.limits.maxPromptChars },
      // Explicit, honest wording: no shell, no scanning, no execution.
      capabilities: { executesCommands: false, scansTargets: false, vision: runtime.mode === 'live' },
    });
  }),
);

/* ── Streaming chat ─────────────────────────────────────────────────── */
router.post(
  '/chat',
  chatLimiter,
  asyncH(async (req, res) => {
    const body = req.body || {};
    const message = String(body.message ?? '').slice(0, config.limits.maxPromptChars).trim();
    const section = String(body.section || 'assistant');
    const language = ['en', 'ml', 'both'].includes(body.language) ? body.language : req.user.language;
    const style = ['concise', 'balanced', 'detailed'].includes(body.style) ? body.style : req.user.aiStyle;

    if (!message && !body.attachments?.length) {
      throw new HttpError(400, 'empty_message', 'Type a message to continue.');
    }
    if (message.length > config.limits.maxPromptChars) {
      throw new HttpError(413, 'message_too_long', 'That message is too long. Please shorten it.');
    }

    const runtime = await aiRuntime();
    const usage = await dailyUsage(req.user.id);
    if (usage.messages >= runtime.usageLimit) {
      throw new HttpError(429, 'daily_limit', `Daily AI limit reached (${runtime.usageLimit} messages). It resets on a rolling 24-hour window.`);
    }

    const attachments = (Array.isArray(body.attachments) ? body.attachments.slice(0, 2) : [])
      .map(normalizeAttachment)
      .filter(Boolean);

    const conversation = await ensureConversation({
      conversationId: body.conversationId,
      userId: req.user.id,
      section,
      firstMessage: message,
    });

    // Persist the user message first so history survives a stream failure.
    const attachmentMeta = [];
    for (const attachment of attachments) {
      const saved = await one(
        `INSERT INTO uploads (user_id, filename, mime, size_bytes, kind, content)
         VALUES ($1, $2, $3, $4, 'image', $5) RETURNING id`,
        [req.user.id, `screenshot.${attachment.mime.split('/')[1]}`, attachment.mime, attachment.bytes, attachment.base64],
      );
      attachmentMeta.push({ uploadId: saved.id, mime: attachment.mime, kind: 'image' });
    }

    const userMessage = await one(
      `INSERT INTO messages (conversation_id, user_id, role, content, meta)
       VALUES ($1, $2, 'user', $3, $4) RETURNING id, created_at`,
      [conversation.id, req.user.id, message || '(image attached)', JSON.stringify({ attachments: attachmentMeta })],
    );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseSend(res, {
      type: 'start',
      conversationId: conversation.id,
      userMessageId: userMessage.id,
      demo: runtime.mode === 'demo',
      model: runtime.model,
      provider: runtime.provider,
    });

    const started = Date.now();
    const abort = new AbortController();
    req.on('close', () => abort.abort());

    try {
      // ── Safety screening ───────────────────────────────────────────
      const screened = screenPrompt(message);
      if (screened.blocked) {
        const refusal = refusalMarkdown(screened.messages, language);
        for (const chunk of refusal.match(/[\s\S]{1,60}/g) || []) {
          sseSend(res, { type: 'delta', text: chunk });
          await new Promise((resolve) => setTimeout(resolve, 8));
        }
        const stored = await one(
          `INSERT INTO messages (conversation_id, user_id, role, content, meta, provider, model)
           VALUES ($1, $2, 'assistant', $3, $4, 'policy', 'safety-filter') RETURNING id`,
          [conversation.id, req.user.id, refusal, JSON.stringify({ blocked: true, category: screened.category })],
        );
        await query('UPDATE conversations SET updated_at = now() WHERE id = $1', [conversation.id]);
        await query(
          `INSERT INTO api_usage (user_id, provider, model, kind, status, error, latency_ms)
           VALUES ($1, 'policy', 'safety-filter', 'chat', 'blocked', $2, $3)`,
          [req.user.id, screened.category, Date.now() - started],
        );
        await audit(req, 'ai.blocked_request', {
          targetType: 'conversation',
          targetId: conversation.id,
          detail: { category: screened.category },
        });
        sseSend(res, { type: 'done', messageId: stored.id, blocked: true, category: screened.category, demo: runtime.mode === 'demo' });
        return res.end();
      }

      // ── Context + memories ─────────────────────────────────────────
      const memories = await loadMemories(req.user.id);
      const history = await conversationContext(conversation.id, req.user.id);
      const system = buildSystemPrompt({ language, style, section, memories });

      const messages = history.map((entry) => ({ role: entry.role, content: entry.content }));
      if (attachments.length) {
        const last = messages[messages.length - 1];
        last.attachments = attachments.map((attachment) => ({
          kind: 'image',
          mime: attachment.mime,
          data: attachment.base64,
        }));
      }

      const result = await streamChat({
        messages,
        system,
        language,
        section,
        signal: abort.signal,
        onToken: (text) => sseSend(res, { type: 'delta', text }),
      });

      const stored = await one(
        `INSERT INTO messages
           (conversation_id, user_id, role, content, model, provider, tokens_in, tokens_out, meta)
         VALUES ($1, $2, 'assistant', $3, $4, $5, $6, $7, $8) RETURNING id, created_at`,
        [
          conversation.id,
          req.user.id,
          result.text,
          result.model,
          result.provider,
          result.tokensIn,
          result.tokensOut,
          JSON.stringify({ demo: result.demo, truncated: Boolean(result.aborted) }),
        ],
      );

      const saveHistory = req.user.saveHistory !== false;
      await query(
        `UPDATE conversations
            SET updated_at = now(), model = $2, provider = $3, is_demo = $4,
                title = CASE WHEN title IN ('New chat', '') THEN $5 ELSE title END
          WHERE id = $1`,
        [
          conversation.id,
          result.model,
          result.provider,
          result.demo,
          String(message || 'New chat').slice(0, 70),
        ],
      );

      await query(
        `INSERT INTO api_usage (user_id, provider, model, kind, tokens_in, tokens_out, latency_ms, status)
         VALUES ($1, $2, $3, 'chat', $4, $5, $6, $7)`,
        [req.user.id, result.provider, result.model, result.tokensIn, result.tokensOut, Date.now() - started, result.demo ? 'demo' : 'ok'],
      );

      if (!saveHistory) {
        // History disabled by the user: keep only this turn, discard older messages.
        await query(
          `DELETE FROM messages WHERE conversation_id = $1 AND id <> $2 AND id <> $3`,
          [conversation.id, userMessage.id, stored.id],
        );
      }

      sseSend(res, {
        type: 'done',
        messageId: stored.id,
        conversationId: conversation.id,
        demo: result.demo,
        provider: result.provider,
        model: result.model,
        tokensIn: result.tokensIn,
        tokensOut: result.tokensOut,
        title: conversation.title,
      });
      res.end();
    } catch (error) {
      console.error('[chat] stream failed', error.message);
      await query(
        `INSERT INTO api_usage (user_id, provider, model, kind, status, error, latency_ms)
         VALUES ($1, $2, $3, 'chat', 'error', $4, $5)`,
        [req.user.id, runtime.provider, runtime.model, String(error.message).slice(0, 240), Date.now() - started],
      ).catch(() => {});
      if (!res.headersSent) throw error;
      sseSend(res, {
        type: 'error',
        code: error.code || 'ai_error',
        message:
          error.status === 429
            ? 'The AI provider quota is exhausted. Please try again later.'
            : 'The assistant could not finish that reply. Please try again.',
      });
      res.end();
    }
  }),
);

/* ── Regenerate ─────────────────────────────────────────────────────── */
router.post(
  '/chat/regenerate',
  chatLimiter,
  asyncH(async (req, res) => {
    const conversationId = String(req.body?.conversationId || '');
    const conversation = await one('SELECT * FROM conversations WHERE id = $1 AND user_id = $2', [
      conversationId,
      req.user.id,
    ]);
    if (!conversation) throw new HttpError(404, 'not_found', 'Conversation not found.');

    const lastAssistant = await one(
      `SELECT id FROM messages WHERE conversation_id = $1 AND role = 'assistant'
        ORDER BY created_at DESC LIMIT 1`,
      [conversationId],
    );
    if (lastAssistant) {
      await query('DELETE FROM messages WHERE id = $1', [lastAssistant.id]);
    }

    const runtime = await aiRuntime();
    const language = ['en', 'ml', 'both'].includes(req.body?.language) ? req.body.language : req.user.language;
    const style = req.user.aiStyle;
    const memories = await loadMemories(req.user.id);
    const history = await conversationContext(conversationId, req.user.id);
    if (!history.length) throw new HttpError(400, 'nothing_to_regenerate', 'There is no message to regenerate.');

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    sseSend(res, { type: 'start', conversationId, demo: runtime.mode === 'demo', model: runtime.model, provider: runtime.provider });

    const abort = new AbortController();
    req.on('close', () => abort.abort());
    const started = Date.now();

    try {
      const result = await streamChat({
        messages: history,
        system: buildSystemPrompt({ language, style, section: conversation.section, memories }),
        language,
        section: conversation.section,
        signal: abort.signal,
        onToken: (text) => sseSend(res, { type: 'delta', text }),
      });
      const stored = await one(
        `INSERT INTO messages
           (conversation_id, user_id, role, content, model, provider, tokens_in, tokens_out, meta)
         VALUES ($1, $2, 'assistant', $3, $4, $5, $6, $7, $8) RETURNING id`,
        [conversation.id, req.user.id, result.text, result.model, result.provider, result.tokensIn, result.tokensOut, JSON.stringify({ demo: result.demo, regenerated: true })],
      );
      await query('UPDATE conversations SET updated_at = now() WHERE id = $1', [conversation.id]);
      await query(
        `INSERT INTO api_usage (user_id, provider, model, kind, tokens_in, tokens_out, latency_ms, status)
         VALUES ($1, $2, $3, 'chat', $4, $5, $6, $7)`,
        [req.user.id, result.provider, result.model, result.tokensIn, result.tokensOut, Date.now() - started, result.demo ? 'demo' : 'ok'],
      );
      sseSend(res, { type: 'done', messageId: stored.id, demo: result.demo, model: result.model, provider: result.provider });
      res.end();
    } catch (error) {
      if (!res.headersSent) throw error;
      sseSend(res, { type: 'error', code: error.code || 'ai_error', message: 'Could not regenerate that reply. Please try again.' });
      res.end();
    }
  }),
);

/* ── Conversations ──────────────────────────────────────────────────── */
router.get(
  '/conversations',
  asyncH(async (req, res) => {
    const search = String(req.query.search || '').trim();
    const list = await rows(
      `SELECT c.id, c.title, c.section, c.model, c.provider, c.is_demo, c.created_at, c.updated_at,
              count(m.id)::int AS message_count,
              coalesce((SELECT left(content, 140) FROM messages WHERE conversation_id = c.id AND role = 'assistant' ORDER BY created_at DESC LIMIT 1), '') AS preview
         FROM conversations c
         LEFT JOIN messages m ON m.conversation_id = c.id
        WHERE c.user_id = $1 AND c.archived = false
          AND ($2 = '' OR c.title ILIKE '%' || $2 || '%')
        GROUP BY c.id
        ORDER BY c.updated_at DESC
        LIMIT 100`,
      [req.user.id, search],
    );
    res.json({ conversations: list });
  }),
);

router.post(
  '/conversations',
  asyncH(async (req, res) => {
    const title = String(req.body?.title || 'New chat').slice(0, 80);
    const section = String(req.body?.section || 'assistant');
    const created = await one(
      'INSERT INTO conversations (user_id, title, section) VALUES ($1, $2, $3) RETURNING *',
      [req.user.id, title, section],
    );
    res.status(201).json({ conversation: created });
  }),
);

router.patch(
  '/conversations/:id',
  asyncH(async (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 80);
    if (!title) throw new HttpError(400, 'invalid_title', 'Give the conversation a name.');
    const updated = await one(
      'UPDATE conversations SET title = $1, updated_at = now() WHERE id = $2 AND user_id = $3 RETURNING *',
      [title, req.params.id, req.user.id],
    );
    if (!updated) throw new HttpError(404, 'not_found', 'Conversation not found.');
    res.json({ conversation: updated });
  }),
);

router.delete(
  '/conversations/:id',
  asyncH(async (req, res) => {
    const deleted = await one(
      'DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id],
    );
    if (!deleted) throw new HttpError(404, 'not_found', 'Conversation not found.');
    await audit(req, 'chat.conversation_deleted', { targetType: 'conversation', targetId: req.params.id });
    res.json({ ok: true });
  }),
);

router.get(
  '/conversations/:id/messages',
  asyncH(async (req, res) => {
    const conversation = await one('SELECT * FROM conversations WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (!conversation) throw new HttpError(404, 'not_found', 'Conversation not found.');
    const messages = await rows(
      `SELECT id, role, content, model, provider, tokens_in, tokens_out, meta, created_at
         FROM messages WHERE conversation_id = $1 AND user_id = $2 ORDER BY created_at ASC`,
      [req.params.id, req.user.id],
    );
    res.json({ conversation, messages });
  }),
);

router.delete(
  '/conversations/:id/messages',
  asyncH(async (req, res) => {
    const conversation = await one('SELECT id FROM conversations WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (!conversation) throw new HttpError(404, 'not_found', 'Conversation not found.');
    await query('DELETE FROM messages WHERE conversation_id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    res.json({ ok: true, message: 'Conversation cleared.' });
  }),
);

router.get(
  '/conversations/:id/export',
  asyncH(async (req, res) => {
    const conversation = await one('SELECT * FROM conversations WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (!conversation) throw new HttpError(404, 'not_found', 'Conversation not found.');
    const messages = await rows(
      'SELECT role, content, created_at FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC',
      [req.params.id],
    );
    const markdown = [
      `# ${conversation.title}`,
      `_Exported from MJ CYBER AI on ${new Date().toISOString()}_`,
      '',
      ...messages.map(
        (message) => `## ${message.role === 'assistant' ? 'MJ CYBER AI' : 'You'}\n\n${message.content}\n`,
      ),
    ].join('\n');
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="mj-cyber-ai-${conversation.id}.md"`);
    res.send(markdown);
  }),
);

/* ── User-controlled AI memory ──────────────────────────────────────── */
router.get(
  '/memories',
  asyncH(async (req, res) => {
    const list = await rows(
      'SELECT id, label, value, source, created_at FROM user_memories WHERE user_id = $1 ORDER BY updated_at DESC',
      [req.user.id],
    );
    res.json({ memories: list, enabled: req.user.memoryEnabled });
  }),
);

router.post(
  '/memories',
  asyncH(async (req, res) => {
    const label = String(req.body?.label || '').trim().slice(0, 60);
    const value = String(req.body?.value || '').trim().slice(0, 400);
    if (!label || !value) throw new HttpError(400, 'invalid_memory', 'Provide both a label and a value.');
    const saved = await one(
      `INSERT INTO user_memories (user_id, label, value) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, lower(label)) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
       RETURNING id, label, value`,
      [req.user.id, label, value],
    );
    res.status(201).json({ memory: saved });
  }),
);

router.delete(
  '/memories/:id',
  asyncH(async (req, res) => {
    await query('DELETE FROM user_memories WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  }),
);

export default router;
