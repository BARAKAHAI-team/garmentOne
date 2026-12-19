import { z } from 'zod';

const KEY_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
const ASSIGNMENT_KEY_PATTERN = /^[a-z_]+\.[a-z_]+$/;

export function sanitizePlainText(raw: string): string {
  return Array.from(raw)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127 && (code < 128 || code > 159);
    })
    .join('')
    .trim();
}

const inputValSchema = z.union([
  z.boolean(),
  z
    .number()
    .finite()
    .min(0, 'Input cannot be negative')
    .max(100_000, 'Input cannot exceed 100000'),
  z.null(),
]);

export const inputsRecordSchema = z
  .record(z.string(), inputValSchema)
  .refine((obj) => Object.keys(obj).length <= 100, {
    message: 'Too many input fields (maximum 100)',
  })
  .refine((obj) => Object.keys(obj).every((k) => KEY_PATTERN.test(k)), {
    message: 'Invalid input field key format',
  });

export const assignmentsRecordSchema = z
  .record(z.string(), z.string().regex(KEY_PATTERN))
  .refine((obj) => Object.keys(obj).length <= 40, {
    message: 'Too many assignment entries (maximum 40)',
  })
  .refine((obj) => Object.keys(obj).every((k) => k.length <= 80 && ASSIGNMENT_KEY_PATTERN.test(k)), {
    message: 'Invalid assignment key format',
  })
  .optional()
  .default({});

export const fabricNamesRecordSchema = z
  .record(
    z.string().regex(KEY_PATTERN),
    z
      .string()
      .transform(sanitizePlainText)
      .refine((s) => s.length <= 60, {
        message: 'Fabric name cannot exceed 60 characters',
      })
  )
  .refine((obj) => Object.keys(obj).length <= 10, {
    message: 'Too many fabric names',
  })
  .optional()
  .default({});

export const ratesRecordSchema = z
  .record(
    z.string().regex(KEY_PATTERN),
    z.union([
      z.number().finite().min(0).max(1_000_000),
      z
        .string()
        .trim()
        .regex(/^\d+(?:\.\d{1,2})?$/)
        .refine((s) => Number.parseFloat(s) <= 1_000_000),
    ])
  )
  .optional()
  .default({});

export const calculateOrderSchema = z
  .object({
    quantity: z.number().int().min(1).max(10_000_000),
    rates: ratesRecordSchema,
  })
  .optional();

export const calculateBodySchema = z.object({
  inputs: inputsRecordSchema,
  assignments: assignmentsRecordSchema,
  fabric_names: fabricNamesRecordSchema,
  order: calculateOrderSchema,
});

export const estimateMetaSchema = z
  .object({
    merchandiser: z.string().trim().max(120).optional(),
    buyer: z.string().trim().max(120).optional(),
    season: z.string().trim().max(80).optional(),
    style_name: z.string().trim().max(120).optional(),
    washing_type: z.string().trim().max(120).optional(),
    special_treatment: z.string().trim().max(160).optional(),
  })
  .optional()
  .default({});

export const estimateLineInputSchema = z.object({
  garment_slug: z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/),
  label: z.string().trim().min(1).max(80).optional(),
  quantity: z.number().int().min(1).max(10_000_000).default(1),
  inputs: inputsRecordSchema,
  assignments: assignmentsRecordSchema,
  fabric_names: fabricNamesRecordSchema,
  rates: ratesRecordSchema,
});

export const estimateRequestSchema = z.object({
  lines: z.array(estimateLineInputSchema).min(1).max(10),
  meta: estimateMetaSchema,
});
