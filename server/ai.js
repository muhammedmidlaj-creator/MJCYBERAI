import { config } from './config.js';
import { aiConfig } from './settings.js';
import { guardOutput } from './safety.js';
import { demoAnswer, demoVisionAnswer } from './demo-ai.js';

export class AiError extends Error {
  constructor(code, message, { status = 502, retryable = false } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

/** Effective runtime AI state (never exposes the key). */
export async function aiRuntime() {
  const cfg = await aiConfig();
  const live = cfg.configured && !cfg.demoForced;
  return {
    mode: live ? 'live' : 'demo',
    provider: live ? cfg.provider : 'demo',
    model: live ? cfg.model : 'mj-demo-knowledge-base',
    configured: cfg.configured,
    keySource: cfg.keySource,
    keyHint: cfg.keyHint,
    usageLimit: cfg.usageLimit,
  };
}

const toGeminiContents = (messages) =>
  messages
    .filter((message) => message.role !== 'system')
    .map((message) => {
      const parts = [];
      const attachments = Array.isArray(message.attachments) ? message.attachments : [];
      for (const attachment of attachments) {
        if (attachment?.kind === 'image' && attachment.data && attachment.mime) {
          parts.push({
            inlineData: {
              mimeType: attachment.mime,
              data: String(attachment.data).replace(/^data:[^;]+;base64,/, ''),
            },
          });
        }
      }
      parts.push({ text: String(message.content || '(no text)') });
      return { role: message.role === 'assistant' ? 'model' : 'user', parts };
    });

async function* sseLines(response) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';
    for (const chunk of chunks) {
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          yield JSON.parse(data);
        } catch {
          /* keep-alive or partial frame */
        }
      }
    }
  }
}

async function* geminiStream({ apiKey, model, system, messages, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:streamGenerateContent?alt=sse`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: toGeminiContents(messages),
      generationConfig: { temperature: 0.55, topP: 0.95, maxOutputTokens: 2600 },
      safetySettings: [
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    if (response.status === 400 && /API key not valid|API_KEY_INVALID/i.test(detail)) {
      throw new AiError('invalid_key', 'The configured AI API key was rejected. Update GEMINI_API_KEY.', {
        status: 502,
      });
    }
    if (response.status === 403) {
      throw new AiError('ai_forbidden', 'The AI provider denied the request (403). Check key restrictions and billing.', {
        status: 502,
      });
    }
    if (response.status === 429) {
      throw new AiError('ai_quota', 'The AI provider quota is exhausted. Try again later or raise the provider limit.', {
        status: 429,
      });
    }
    throw new AiError('ai_error', `AI provider error (${response.status}).`, { status: 502, retryable: true });
  }

  for await (const frame of sseLines(response)) {
    const text =
      frame.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') ?? '';
    const usage = frame.usageMetadata;
    yield {
      text,
      tokensIn: usage?.promptTokenCount || 0,
      tokensOut: usage?.candidatesTokenCount || 0,
    };
  }
}

async function* openaiStream({ apiKey, model, baseUrl, system, messages, signal }) {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.55,
      max_tokens: 2600,
      messages: [{ role: 'system', content: system }, ...messages.map((message) => ({
        role: message.role,
        content: message.content,
      }))],
    }),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    if (response.status === 401) {
      throw new AiError('invalid_key', 'The configured OpenAI-compatible key was rejected.', { status: 502 });
    }
    if (response.status === 429) {
      throw new AiError('ai_quota', 'Provider quota or rate limit reached.', { status: 429 });
    }
    throw new AiError('ai_error', `Provider error (${response.status}): ${detail.slice(0, 160)}`, {
      status: 502,
      retryable: true,
    });
  }

  for await (const frame of sseLines(response)) {
    const text = frame.choices?.[0]?.delta?.content ?? '';
    if (text) yield { text, tokensIn: frame.usage?.prompt_tokens || 0, tokensOut: frame.usage?.completion_tokens || 0 };
  }
}

async function* demoStream({ prompt, language, section }) {
  const answer = demoAnswer({ prompt, language, section });
  const chunks = answer.match(/[\s\S]{1,48}/g) || [];
  for (const chunk of chunks) {
    await new Promise((resolve) => setTimeout(resolve, 12));
    yield { text: chunk };
  }
}

/**
 * Stream a completion. Always resolves through `onToken` and returns the full text.
 * @returns {Promise<{text:string,tokensIn:number,tokensOut:number,provider:string,model:string,demo:boolean}>}
 */
export async function streamChat({ messages, system, language = 'both', section = 'assistant', onToken, signal }) {
  const runtime = await aiRuntime();
  const lastUser = [...messages].reverse().find((message) => message.role === 'user');
  const prompt = lastUser?.content || '';

  let text = '';
  let tokensIn = 0;
  let tokensOut = 0;

  const timeout = AbortSignal.timeout(config.ai.requestTimeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  try {
    const generator =
      runtime.mode === 'demo'
        ? demoStream({ prompt, language, section })
        : runtime.provider === 'openai'
          ? openaiStream({
              apiKey: (await aiConfig()).apiKey,
              model: runtime.model,
              baseUrl: config.ai.openaiBaseUrl,
              system,
              messages,
              signal: combined,
            })
          : geminiStream({
              apiKey: (await aiConfig()).apiKey,
              model: runtime.model,
              system,
              messages,
              signal: combined,
            });

    for await (const frame of generator) {
      if (frame.text) {
        text += frame.text;
        onToken?.(frame.text);
      }
      tokensIn = frame.tokensIn || tokensIn;
      tokensOut = frame.tokensOut || tokensOut;
    }
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      if (signal?.aborted) {
        // client disconnected: keep whatever streamed so far
        return {
          text: guardOutput(text),
          tokensIn,
          tokensOut,
          provider: runtime.provider,
          model: runtime.model,
          demo: runtime.mode === 'demo',
          aborted: true,
        };
      }
      throw new AiError('ai_timeout', 'The AI provider took too long to respond. Please try again.', {
        status: 504,
        retryable: true,
      });
    }
    throw new AiError('ai_error', `AI request failed: ${error.message}`, { status: 502, retryable: true });
  }

  const finalText = guardOutput(text);
  if (!finalText) {
    throw new AiError('ai_empty', 'The AI provider returned an empty response. Please try again.', {
      status: 502,
      retryable: true,
    });
  }

  return {
    text: finalText,
    tokensIn: tokensIn || Math.ceil(prompt.length / 4),
    tokensOut: tokensOut || Math.ceil(finalText.length / 4),
    provider: runtime.provider,
    model: runtime.model,
    demo: runtime.mode === 'demo',
  };
}

/** Vision analysis for uploaded terminal screenshots. */
export async function analyzeImage({ image, question, language = 'both', system }) {
  const runtime = await aiRuntime();
  if (runtime.mode === 'demo') {
    return { text: demoVisionAnswer(language), provider: 'demo', model: runtime.model, demo: true };
  }
  const messages = [
    {
      role: 'user',
      content:
        question ||
        'Analyse this screenshot of a terminal or error message. Identify the error, explain the cause, give the exact fix commands with expected output, and note any risk.',
      attachments: [{ kind: 'image', mime: image.mime, data: image.base64 }],
    },
  ];
  return streamChat({ messages, system, language, section: 'assistant' });
}
