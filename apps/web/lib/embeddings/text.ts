export const EMBEDDING_DIMENSIONS = 768;

export const DEFAULT_CHUNK_CHARS = 6000;
export const DEFAULT_CHUNK_OVERLAP = 400;

export interface EmbeddingTextFields {
  title: string;
  errorText: string;
  solutionText: string;
  note: string;
}

/**
 * Builds the text sent to Gemini for a saved fix. The title, error and solution
 * carry most of the meaning; the personal note is included when present.
 */
export function buildEmbeddingText(fields: EmbeddingTextFields): string {
  const sections: string[] = [];

  if (fields.title.trim()) sections.push(`Title: ${fields.title.trim()}`);
  if (fields.errorText.trim()) sections.push(`Error: ${fields.errorText.trim()}`);
  if (fields.solutionText.trim()) sections.push(`Solution: ${fields.solutionText.trim()}`);
  if (fields.note.trim()) sections.push(`Note: ${fields.note.trim()}`);

  return sections.join('\n\n');
}

/**
 * Splits long text into overlapping chunks that fit comfortably within the
 * embedding model's input limit. Tries to break on whitespace near the limit.
 */
export function chunkText(
  text: string,
  maxChars = DEFAULT_CHUNK_CHARS,
  overlapChars = DEFAULT_CHUNK_OVERLAP,
): string[] {
  if (!Number.isInteger(maxChars) || maxChars <= 0) {
    throw new RangeError('maxChars must be a positive integer');
  }
  if (!Number.isInteger(overlapChars) || overlapChars < 0 || overlapChars >= maxChars) {
    throw new RangeError('overlapChars must be >= 0 and smaller than maxChars');
  }

  const source = text.trim();
  if (!source) return [];
  if (source.length <= maxChars) return [source];

  const chunks: string[] = [];
  let start = 0;

  while (start < source.length) {
    let end = Math.min(start + maxChars, source.length);

    if (end < source.length) {
      const minBreak = start + Math.floor(maxChars * 0.6);
      const slice = source.slice(minBreak, end);
      const lastWhitespace = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf(' '));
      if (lastWhitespace >= 0) {
        end = minBreak + lastWhitespace + 1;
      }
    }

    const chunk = source.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= source.length) break;

    const nextStart = Math.max(0, end - overlapChars);
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}

/**
 * Combines chunk embeddings into one unit-length vector by averaging each
 * dimension and normalizing. Gemini recommends normalizing reduced-dimension
 * embeddings before cosine similarity search.
 */
export function averageEmbeddings(
  vectors: readonly (readonly number[])[],
  dimensions = EMBEDDING_DIMENSIONS,
): number[] {
  if (vectors.length === 0) {
    throw new Error('At least one embedding vector is required.');
  }

  const totals = new Array<number>(dimensions).fill(0);

  for (const vector of vectors) {
    if (vector.length !== dimensions) {
      throw new Error(`Expected a ${dimensions}-dimensional embedding vector.`);
    }
    for (let index = 0; index < dimensions; index += 1) {
      const value = vector[index];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new Error('Embedding vectors must contain finite numbers only.');
      }
      totals[index] = (totals[index] ?? 0) + value;
    }
  }

  const averaged = totals.map((total) => total / vectors.length);
  const magnitude = Math.sqrt(averaged.reduce((sum, value) => sum + value * value, 0));
  if (magnitude === 0) {
    throw new Error('Embedding vector has zero magnitude.');
  }

  return averaged.map((value) => value / magnitude);
}
