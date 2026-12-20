import { z } from 'zod';

export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 32;
export const MAX_TITLE_LENGTH = 200;
export const MAX_ERROR_LENGTH = 5000;
export const MAX_SOLUTION_LENGTH = 10000;
export const MAX_NOTE_LENGTH = 2000;

export const tagSchema = z
  .string()
  .trim()
  .min(1, 'Tags cannot be empty')
  .max(MAX_TAG_LENGTH, `Tags can be at most ${MAX_TAG_LENGTH} characters`);

const sourceUrlSchema = z.union([z.url('Enter a valid URL'), z.literal('')]);

const fixFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Add a short title')
    .max(MAX_TITLE_LENGTH, `Title can be at most ${MAX_TITLE_LENGTH} characters`),
  errorText: z
    .string()
    .trim()
    .max(MAX_ERROR_LENGTH, `Error text can be at most ${MAX_ERROR_LENGTH} characters`)
    .default(''),
  solutionText: z
    .string()
    .trim()
    .max(MAX_SOLUTION_LENGTH, `Solution can be at most ${MAX_SOLUTION_LENGTH} characters`)
    .default(''),
  note: z
    .string()
    .trim()
    .max(MAX_NOTE_LENGTH, `Note can be at most ${MAX_NOTE_LENGTH} characters`)
    .default(''),
  sourceUrl: sourceUrlSchema.default(''),
  sourceDomain: z.string().trim().max(253, 'Source domain is too long').default(''),
  tags: z.array(tagSchema).max(MAX_TAGS, `Use at most ${MAX_TAGS} tags`).default([]),
});

function hasErrorOrSolution(value: { errorText: string; solutionText: string }): boolean {
  return value.errorText.length > 0 || value.solutionText.length > 0;
}

export const fixDraftSchema = fixFieldsSchema.refine(hasErrorOrSolution, {
  path: ['errorText'],
  message: 'Add the error or the solution so future you knows what this fixes',
});

export const fixSchema = fixFieldsSchema
  .extend({
    id: z.uuid(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(hasErrorOrSolution, {
    path: ['errorText'],
    message: 'A fix needs an error or a solution',
  });

export const fixListSchema = z.array(fixSchema);

export type FixDraftInput = z.input<typeof fixDraftSchema>;
export type FixDraft = z.output<typeof fixDraftSchema>;
export type Fix = z.infer<typeof fixSchema>;

export { sourceUrlSchema };
