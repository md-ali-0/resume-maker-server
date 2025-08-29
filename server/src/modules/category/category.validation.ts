import i18n from '@config/i18n-compat';
import { z } from 'zod';

export const categoryIdSchema = z.object({
  id: z.string().uuid(i18n.__('validation.category_id_invalid_format')),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .min(1, i18n.__('validation.category_name_required'))
    .max(255, i18n.__('validation.category_name_max_length')),
  description: z
    .string()
    .max(1000, i18n.__('validation.category_description_max_length'))
    .optional()
    .nullable(),
});

export const updateCategorySchema = createCategorySchema.partial(); // All fields optional for updates

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
