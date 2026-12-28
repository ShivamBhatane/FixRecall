export {
  EMBEDDING_DIMENSIONS,
  averageEmbeddings,
  buildEmbeddingText,
  chunkText,
  type EmbeddingTextFields,
} from './text';
export {
  DEFAULT_GEMINI_EMBEDDING_MODEL,
  EmbeddingUnavailableError,
  GeminiConfigError,
  createGeminiEmbeddingProvider,
  getGeminiConfig,
  type EmbeddingProvider,
  type GeminiEmbeddingConfig,
  type GeminiEmbeddingDeps,
} from './gemini';
