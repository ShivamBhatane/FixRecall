import { fixDraftSchema, type Fix, type FixDraft, type FixPatch } from '@fixrecall/shared';

import type { ValidationIssueLike } from '@/lib/api/errors';
import { buildEmbeddingText, type EmbeddingProvider } from '@/lib/embeddings';

import type { FixesRepository } from './repository';

export class FixValidationError extends Error {
  readonly issues: readonly ValidationIssueLike[];

  constructor(
    issues: readonly ValidationIssueLike[],
    message = 'The updated fix must still contain an error or a solution.',
  ) {
    super(message);
    this.name = 'FixValidationError';
    this.issues = issues;
  }
}

export interface FixesService {
  list(userId: string): Promise<Fix[]>;
  create(userId: string, draft: FixDraft): Promise<Fix>;
  update(userId: string, id: string, patch: FixPatch): Promise<Fix | null>;
  remove(userId: string, id: string): Promise<boolean>;
}

const EMBEDDING_FIELDS = ['title', 'errorText', 'solutionText', 'note'] as const;

function deriveSourceDomain(url: string): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function createFixesService(
  repository: FixesRepository,
  embedder: EmbeddingProvider,
): FixesService {
  return {
    list(userId: string): Promise<Fix[]> {
      return repository.list(userId);
    },

    async create(userId: string, draft: FixDraft): Promise<Fix> {
      const embedding = await embedder.embedDocument(buildEmbeddingText(draft));
      return repository.create(userId, draft, embedding);
    },

    async update(userId: string, id: string, patch: FixPatch): Promise<Fix | null> {
      const existing = await repository.findById(userId, id);
      if (!existing) return null;

      const sourceUrl = patch.sourceUrl ?? existing.sourceUrl;
      const sourceDomain =
        patch.sourceDomain ??
        (patch.sourceUrl !== undefined ? deriveSourceDomain(sourceUrl) : existing.sourceDomain);

      const parsed = fixDraftSchema.safeParse({
        title: patch.title ?? existing.title,
        errorText: patch.errorText ?? existing.errorText,
        solutionText: patch.solutionText ?? existing.solutionText,
        note: patch.note ?? existing.note,
        sourceUrl,
        sourceDomain,
        tags: patch.tags ?? existing.tags,
      });

      if (!parsed.success) {
        throw new FixValidationError(parsed.error.issues);
      }

      const draft = parsed.data;
      const textChanged = EMBEDDING_FIELDS.some(
        (field) => patch[field] !== undefined && patch[field] !== existing[field],
      );
      const embedding = textChanged
        ? await embedder.embedDocument(buildEmbeddingText(draft))
        : undefined;

      return repository.update(userId, id, draft, embedding);
    },

    remove(userId: string, id: string): Promise<boolean> {
      return repository.remove(userId, id);
    },
  };
}
