import { z } from 'zod';

import { fixListSchema, fixSchema } from './fix';

export const apiErrorDetailSchema = z.object({
  path: z.string(),
  message: z.string(),
});

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: z.string().min(1),
    message: z.string().min(1),
    details: z.array(apiErrorDetailSchema).optional(),
  }),
});

export const fixResponseSchema = z.object({
  fix: fixSchema,
});

export const fixListResponseSchema = z.object({
  fixes: fixListSchema,
});

export const exportResponseSchema = z.object({
  exportedAt: z.iso.datetime({ offset: true }),
  fixes: fixListSchema,
});

export type ApiErrorDetail = z.infer<typeof apiErrorDetailSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
export type FixResponse = z.infer<typeof fixResponseSchema>;
export type FixListResponse = z.infer<typeof fixListResponseSchema>;
export type ExportResponse = z.infer<typeof exportResponseSchema>;
