import type { Fix } from '@fixrecall/shared';
import { describe, expect, it, vi } from 'vitest';

import type { EmbeddingProvider } from '@/lib/embeddings';

import type { FixesRepository } from './repository';
import { FixValidationError, createFixesService } from './service';

const existingFix: Fix = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Old title',
  errorText: 'Old error',
  solutionText: 'Old solution',
  note: 'Old note',
  sourceUrl: 'https://example.com/old',
  sourceDomain: 'example.com',
  tags: ['old'],
  createdAt: '2026-12-24T10:00:00.000Z',
  updatedAt: '2026-12-24T10:00:00.000Z',
};

const embedding = new Array<number>(768).fill(0);
embedding[0] = 1;

function setup() {
  const repository: FixesRepository = {
    list: vi.fn(async () => [existingFix]),
    findById: vi.fn(async () => existingFix),
    create: vi.fn(async (_userId, draft, _embedding) => ({
      ...existingFix,
      ...draft,
    })),
    update: vi.fn(async (_userId, _id, draft, _embedding) => ({
      ...existingFix,
      ...draft,
    })),
    remove: vi.fn(async () => true),
  };
  const embedder: EmbeddingProvider = {
    embedDocument: vi.fn(async () => embedding),
    embedQuery: vi.fn(async () => embedding),
  };
  const service = createFixesService(repository, embedder);

  return { repository, embedder, service };
}

describe('createFixesService', () => {
  it('lists through the repository', async () => {
    const { repository, service } = setup();

    await expect(service.list('user-a')).resolves.toEqual([existingFix]);
    expect(repository.list).toHaveBeenCalledWith('user-a');
  });

  it('embeds the combined fix text and creates the row', async () => {
    const { repository, embedder, service } = setup();
    const draft = {
      title: 'New title',
      errorText: 'New error',
      solutionText: 'New solution',
      note: 'New note',
      sourceUrl: 'https://example.com/new',
      sourceDomain: 'example.com',
      tags: ['new'],
    };

    const result = await service.create('user-a', draft);

    expect(embedder.embedDocument).toHaveBeenCalledWith(
      'Title: New title\n\nError: New error\n\nSolution: New solution\n\nNote: New note',
    );
    expect(repository.create).toHaveBeenCalledWith('user-a', draft, embedding);
    expect(result.title).toBe('New title');
  });

  it('does not store anything when embedding generation fails', async () => {
    const { repository, embedder, service } = setup();
    vi.mocked(embedder.embedDocument).mockRejectedValueOnce(new Error('gemini down'));

    await expect(
      service.create('user-a', {
        title: 'New title',
        errorText: 'New error',
        solutionText: '',
        note: '',
        sourceUrl: '',
        sourceDomain: '',
        tags: [],
      }),
    ).rejects.toThrow('gemini down');
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('returns null when updating a fix the user cannot access', async () => {
    const { repository, embedder, service } = setup();
    vi.mocked(repository.findById).mockResolvedValueOnce(null);

    await expect(service.update('user-a', existingFix.id, { title: 'New' })).resolves.toBeNull();
    expect(embedder.embedDocument).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('re-embeds merged text when a text field changes', async () => {
    const { repository, embedder, service } = setup();

    await service.update('user-a', existingFix.id, { solutionText: 'Updated solution' });

    expect(embedder.embedDocument).toHaveBeenCalledWith(
      'Title: Old title\n\nError: Old error\n\nSolution: Updated solution\n\nNote: Old note',
    );
    expect(repository.update).toHaveBeenCalledWith(
      'user-a',
      existingFix.id,
      {
        title: 'Old title',
        errorText: 'Old error',
        solutionText: 'Updated solution',
        note: 'Old note',
        sourceUrl: existingFix.sourceUrl,
        sourceDomain: existingFix.sourceDomain,
        tags: existingFix.tags,
      },
      embedding,
    );
  });

  it('skips embedding when only tags or source fields change', async () => {
    const { repository, embedder, service } = setup();

    await service.update('user-a', existingFix.id, {
      tags: ['cors'],
      sourceUrl: 'https://www.new-example.com/page',
    });

    expect(embedder.embedDocument).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalledWith(
      'user-a',
      existingFix.id,
      expect.objectContaining({
        tags: ['cors'],
        sourceUrl: 'https://www.new-example.com/page',
        sourceDomain: 'new-example.com',
      }),
      undefined,
    );
  });

  it('rejects an update that leaves the fix without an error or solution', async () => {
    const { repository, embedder, service } = setup();
    vi.mocked(repository.findById).mockResolvedValueOnce({
      ...existingFix,
      solutionText: '',
    });

    await expect(
      service.update('user-a', existingFix.id, { errorText: '' }),
    ).rejects.toBeInstanceOf(FixValidationError);
    expect(embedder.embedDocument).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('deletes through the repository', async () => {
    const { repository, service } = setup();

    await expect(service.remove('user-a', existingFix.id)).resolves.toBe(true);
    expect(repository.remove).toHaveBeenCalledWith('user-a', existingFix.id);
  });
});
