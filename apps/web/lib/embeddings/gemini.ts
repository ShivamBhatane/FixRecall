import { EMBEDDING_DIMENSIONS, averageEmbeddings, chunkText } from '@/lib/embeddings/text';

export const DEFAULT_GEMINI_EMBEDDING_MODEL = 'gemini-embedding-001';
export const MAX_EMBEDDING_ATTEMPTS = 4;
const BASE_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 8000;
const REQUEST_TIMEOUT_MS = 20_000;

export class GeminiConfigError extends Error {
  constructor(
    message = 'Embedding generation is not configured. Add GEMINI_API_KEY to apps/web/.env.local, then restart the dashboard.',
  ) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export class EmbeddingUnavailableError extends Error {
  constructor(message = 'Could not generate a search embedding right now. Please try again.') {
    super(message);
    this.name = 'EmbeddingUnavailableError';
  }
}

class RetryableEmbeddingError extends Error {
  readonly retryAfterMs: number | undefined;

  constructor(message: string, retryAfterMs?: number) {
    super(message);
    this.name = 'RetryableEmbeddingError';
    this.retryAfterMs = retryAfterMs;
  }
}

export interface EmbeddingProvider {
  embedDocument(text: string): Promise<number[]>;
  embedQuery(text: string): Promise<number[]>;
}

export interface GeminiEmbeddingConfig {
  apiKey: string;
  model: string;
}

export function getGeminiConfig(): GeminiEmbeddingConfig {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError();
  }

  return {
    apiKey,
    model: process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_GEMINI_EMBEDDING_MODEL,
  };
}

export interface GeminiEmbeddingDeps {
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  getConfig?: () => GeminiEmbeddingConfig;
  timeoutMs?: number;
  maxAttempts?: number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value.trim());
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;
  return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
}

function extractEmbeddingValues(payload: unknown): number[] | null {
  if (!payload || typeof payload !== 'object' || !('embedding' in payload)) return null;
  const embedding = payload.embedding;
  if (!embedding || typeof embedding !== 'object' || !('values' in embedding)) return null;
  const values = embedding.values;
  if (!Array.isArray(values)) return null;
  if (!values.every((value): value is number => typeof value === 'number')) return null;
  return values;
}

type EmbeddingTaskType = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY';

async function requestChunkEmbedding(
  chunk: string,
  config: GeminiEmbeddingConfig,
  deps: Required<Pick<GeminiEmbeddingDeps, 'fetchImpl' | 'timeoutMs'>>,
  taskType: EmbeddingTaskType,
): Promise<number[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:embedContent`;

  let response: Response;
  try {
    response = await deps.fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      body: JSON.stringify({
        model: `models/${config.model}`,
        content: { parts: [{ text: chunk }] },
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS,
      }),
      signal: AbortSignal.timeout(deps.timeoutMs),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'network error';
    throw new RetryableEmbeddingError(`Gemini request failed: ${reason}`);
  }

  if (!response.ok) {
    const bodyText = await response.text().catch(() => '');
    const detail = bodyText.trim().slice(0, 300);

    if (response.status === 429 || response.status === 408 || response.status >= 500) {
      throw new RetryableEmbeddingError(
        `Gemini returned ${response.status}${detail ? `: ${detail}` : ''}`,
        parseRetryAfter(response.headers.get('retry-after')),
      );
    }

    throw new GeminiConfigError(
      `Gemini rejected the embedding request (${response.status}). Check GEMINI_API_KEY and GEMINI_EMBEDDING_MODEL in apps/web/.env.local.`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new RetryableEmbeddingError('Gemini returned invalid JSON.');
  }

  const values = extractEmbeddingValues(payload);
  if (
    !values ||
    values.length !== EMBEDDING_DIMENSIONS ||
    values.some((value) => !Number.isFinite(value))
  ) {
    throw new RetryableEmbeddingError(
      `Gemini returned an unexpected embedding (expected ${EMBEDDING_DIMENSIONS} finite values).`,
    );
  }

  return values;
}

async function embedChunkWithRetry(
  chunk: string,
  config: GeminiEmbeddingConfig,
  deps: Required<
    Pick<GeminiEmbeddingDeps, 'fetchImpl' | 'sleep' | 'random' | 'timeoutMs' | 'maxAttempts'>
  >,
  taskType: EmbeddingTaskType,
): Promise<number[]> {
  for (let attempt = 0; attempt < deps.maxAttempts; attempt += 1) {
    try {
      return await requestChunkEmbedding(chunk, config, deps, taskType);
    } catch (error) {
      if (!(error instanceof RetryableEmbeddingError)) {
        throw error;
      }

      if (attempt >= deps.maxAttempts - 1) {
        break;
      }

      const jitter = Math.floor(deps.random() * 200);
      const exponentialDelay = BASE_RETRY_DELAY_MS * 2 ** attempt;
      const delay = error.retryAfterMs ?? Math.min(MAX_RETRY_DELAY_MS, exponentialDelay + jitter);
      await deps.sleep(delay);
    }
  }

  throw new EmbeddingUnavailableError();
}

/**
 * Creates an embedding provider backed by the Gemini Embed Content REST API.
 * Long fix text is chunked, each chunk is embedded with retry/backoff, and the
 * chunk vectors are averaged into one normalized 768-dimensional vector.
 */
export function createGeminiEmbeddingProvider(deps: GeminiEmbeddingDeps = {}): EmbeddingProvider {
  const resolved = {
    fetchImpl: deps.fetchImpl ?? fetch,
    sleep: deps.sleep ?? defaultSleep,
    random: deps.random ?? Math.random,
    getConfig: deps.getConfig ?? getGeminiConfig,
    timeoutMs: deps.timeoutMs ?? REQUEST_TIMEOUT_MS,
    maxAttempts: deps.maxAttempts ?? MAX_EMBEDDING_ATTEMPTS,
  };

  return {
    async embedDocument(text: string): Promise<number[]> {
      const config = resolved.getConfig();
      const chunks = chunkText(text);
      if (chunks.length === 0) {
        throw new EmbeddingUnavailableError('Cannot embed an empty fix.');
      }

      const vectors: number[][] = [];
      for (const chunk of chunks) {
        vectors.push(await embedChunkWithRetry(chunk, config, resolved, 'RETRIEVAL_DOCUMENT'));
      }

      return averageEmbeddings(vectors, EMBEDDING_DIMENSIONS);
    },

    async embedQuery(text: string): Promise<number[]> {
      const config = resolved.getConfig();
      const query = text.trim();
      if (!query) {
        throw new EmbeddingUnavailableError('Cannot embed an empty search query.');
      }

      const vector = await embedChunkWithRetry(query, config, resolved, 'RETRIEVAL_QUERY');
      return averageEmbeddings([vector], EMBEDDING_DIMENSIONS);
    },
  };
}
