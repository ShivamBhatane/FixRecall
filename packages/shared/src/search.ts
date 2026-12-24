import { z } from 'zod';

import { sourceUrlSchema, tagSchema } from './fix';

export const searchResultSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  snippet: z.string(),
  sourceDomain: z.string(),
  sourceUrl: sourceUrlSchema,
  tags: z.array(tagSchema),
  createdAt: z.iso.datetime({ offset: true }),
  score: z.number(),
});

export type SearchResult = z.infer<typeof searchResultSchema>;
