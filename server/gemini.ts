import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for Gemini 3.5 Transcribe and Gemini 3.8 TTS
export const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export const TEXT_MODEL = 'gemini-helium';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
export const TTS_MODEL = 'gemini-3.8-flash-lite-tts';

export function assertApiKey(): void {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets to use AI features.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const statusProp = (error as { status?: number; statusCode?: number } | null)?.status
    ?? (error as { statusCode?: number } | null)?.statusCode;

  if (statusProp === 503 && raw.includes('GEMINI_API_KEY')) {
    return { status: 503, message: raw };
  }
  if (/API_KEY_INVALID|invalid api key|PERMISSION_DENIED/i.test(raw) || statusProp === 401 || statusProp === 403) {
    return {
      status: 403,
      message: 'The configured Gemini API key was rejected. Please verify the key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(raw) || statusProp === 429) {
    return {
      status: 429,
      message: 'AI quota limit reached. Please wait a moment and try again, or upgrade your API key in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw) || statusProp === 404) {
    return {
      status: 502,
      message: 'The requested AI model endpoint returned not found. Please try again later.',
    };
  }
  return {
    status: typeof statusProp === 'number' && statusProp >= 400 && statusProp < 600 ? statusProp : 500,
    message: raw || 'An unexpected AI service error occurred.',
  };
}

export async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = /503|UNAVAILABLE|overloaded|ETIMEDOUT|ECONNRESET|temporarily/i.test(msg);
      if (!isTransient || attempt > maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt - 1)));
    }
  }
}

export function safeJsonParse<T>(raw: string | undefined, fallbackLabel = 'response'): T {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error(`The AI model returned an empty ${fallbackLabel}. Please try again.`);
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Could not parse structured ${fallbackLabel} from the AI model. Please retry.`);
  }
}
