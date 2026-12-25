import { afterEach, describe, expect, it, vi } from 'vitest';

import { EMBEDDING_DIMENSIONS } from './text';
import {
  DEFAULT_GEMINI_EMBEDDING_MODEL,
  EmbeddingUnavailableError,
  GeminiConfigError,
  createGeminiEmbeddingProvider,
  getGeminiConfig,
} from './gemini';

function vectorWithValue(value: number, index = 0): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  vector[index] = value;
  return vector;
}

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

function fakeFetch(
  handler: (url: string, init: RequestInit | undefined) => Promise<Response>,
): typeof fetch {
  return ((input: RequestInfo | URL, init?: RequestInit) =>
    handler(String(input), init)) as typeof fetch;
}

const config = {
  apiKey: 'test-key',
  model: DEFAULT_GEMINI_EMBEDDING_MODEL,
};

const originalApiKey = process.env.GEMINI_API_KEY;
const originalModel = process.env.GEMINI_EMBEDDING_MODEL;

afterEach(() => {
  if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalApiKey;
  if (originalModel === undefined) delete process.env.GEMINI_EMBEDDING_MODEL;
  else process.env.GEMINI_EMBEDDING_MODEL = originalModel;
  vi.restoreAllMocks();
});

describe('getGeminiConfig', () => {
  it('throws a configuration error when GEMINI_API_KEY is missing', () => {
    delete process.env.GEMINI_API_KEY;
    expect(() => getGeminiConfig()).toThrow(GeminiConfigError);
  });

  it('uses the default model and allows overriding it', () => {
    process.env.GEMINI_API_KEY = '  secret-key  ';
    delete process.env.GEMINI_EMBEDDING_MODEL;
    expect(getGeminiConfig()).toEqual({
      apiKey: 'secret-key',
      model: DEFAULT_GEMINI_EMBEDDING_MODEL,
    });

    process.env.GEMINI_EMBEDDING_MODEL = 'custom-model';
    expect(getGeminiConfig().model).toBe('custom-model');
  });
});

describe('createGeminiEmbeddingProvider', () => {
  it('calls the Gemini embedContent endpoint with the expected payload and headers', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ embedding: { values: vectorWithValue(1) } }),
    );
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep: async () => undefined,
    });

    const result = await provider.embedDocument('Title: Fix CORS\n\nError: Blocked');

    expect(result).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(result[0]).toBeCloseTo(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(
      `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_EMBEDDING_MODEL}:embedContent`,
    );
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'test-key',
    });
    expect(JSON.parse(String(init.body))).toEqual({
      model: `models/${DEFAULT_GEMINI_EMBEDDING_MODEL}`,
      content: { parts: [{ text: 'Title: Fix CORS\n\nError: Blocked' }] },
      taskType: 'RETRIEVAL_DOCUMENT',
      outputDimensionality: EMBEDDING_DIMENSIONS,
    });
  });

  it('embeds search queries with RETRIEVAL_QUERY and normalizes the vector', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ embedding: { values: vectorWithValue(3, 2) } }),
    );
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep: async () => undefined,
    });

    const result = await provider.embedQuery('  browser refuses API call  ');

    expect(result).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(result[2]).toBeCloseTo(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      model: `models/${DEFAULT_GEMINI_EMBEDDING_MODEL}`,
      content: { parts: [{ text: 'browser refuses API call' }] },
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: EMBEDDING_DIMENSIONS,
    });
  });

  it('rejects an empty search query without calling Gemini', async () => {
    const fetchMock = vi.fn();
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep: async () => undefined,
    });

    await expect(provider.embedQuery('   ')).rejects.toBeInstanceOf(EmbeddingUnavailableError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('retries 429 responses using Retry-After and then succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } }),
      )
      .mockResolvedValueOnce(jsonResponse({ embedding: { values: vectorWithValue(1) } }));
    const sleep = vi.fn(async () => undefined);
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep,
    });

    const result = await provider.embedDocument('some text');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(2000);
    expect(result).toHaveLength(EMBEDDING_DIMENSIONS);
  });

  it('backs off exponentially on 5xx errors and gives up after max attempts', async () => {
    const fetchMock = vi.fn(async () => new Response('server error', { status: 503 }));
    const sleep = vi.fn(async () => undefined);
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep,
      random: () => 0,
      maxAttempts: 3,
    });

    await expect(provider.embedDocument('some text')).rejects.toBeInstanceOf(
      EmbeddingUnavailableError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[500], [1000]]);
  });

  it('retries network failures and succeeds on a later attempt', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('socket hang up'))
      .mockResolvedValueOnce(jsonResponse({ embedding: { values: vectorWithValue(1) } }));
    const sleep = vi.fn(async () => undefined);
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep,
      random: () => 0,
    });

    await expect(provider.embedDocument('some text')).resolves.toHaveLength(EMBEDDING_DIMENSIONS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(500);
  });

  it('does not retry authentication errors and reports a config error', async () => {
    const fetchMock = vi.fn(async () => new Response('bad key', { status: 401 }));
    const sleep = vi.fn(async () => undefined);
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep,
    });

    await expect(provider.embedDocument('some text')).rejects.toBeInstanceOf(GeminiConfigError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('rejects wrong-sized embeddings after retrying', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ embedding: { values: [1, 2, 3] } }));
    const sleep = vi.fn(async () => undefined);
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep,
      maxAttempts: 2,
    });

    await expect(provider.embedDocument('some text')).rejects.toBeInstanceOf(
      EmbeddingUnavailableError,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('chunks long fix text, embeds each chunk, and averages the vectors', async () => {
    let call = 0;
    const fetchMock = vi.fn(async () => {
      call += 1;
      return jsonResponse({
        embedding: { values: vectorWithValue(1, call === 1 ? 0 : 1) },
      });
    });
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      getConfig: () => config,
      sleep: async () => undefined,
    });

    const longText = Array.from({ length: 1500 }, (_, index) => `word${index}`).join(' ');
    const result = await provider.embedDocument(longText);

    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    expect(result).toHaveLength(EMBEDDING_DIMENSIONS);
    const magnitude = Math.sqrt(result.reduce((sum, value) => sum + value * value, 0));
    expect(magnitude).toBeCloseTo(1);
    expect(result[0]).toBeGreaterThan(0);
    expect(result[1]).toBeGreaterThan(0);
  });

  it('throws GeminiConfigError before making a request when no key is set', async () => {
    delete process.env.GEMINI_API_KEY;
    const fetchMock = vi.fn();
    const provider = createGeminiEmbeddingProvider({
      fetchImpl: fakeFetch(fetchMock),
      sleep: async () => undefined,
    });

    await expect(provider.embedDocument('some text')).rejects.toBeInstanceOf(GeminiConfigError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
