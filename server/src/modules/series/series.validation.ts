import i18n from '@config/i18n-compat';
import { z } from 'zod';

export const seriesIdSchema = z.object({
  id: z.string().uuid(i18n.__('validation.series_id_invalid_format')),
});

export const createSeriesSchema = z.object({
  name: z
    .string()
    .min(1, i18n.__('validation.series_name_required'))
    .max(255, i18n.__('validation.series_name_max_length')),
  description: z
    .string()
    .max(1000, i18n.__('validation.series_description_max_length'))
    .optional()
    .nullable(),
});

export const updateSeriesSchema = createSeriesSchema.partial(); // All fields optional for updates

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;
export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;
