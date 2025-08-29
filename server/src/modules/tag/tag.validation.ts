import i18n from '@config/i18n-compat';
import { z } from 'zod';

export const tagIdSchema = z.object({
  id: z.string().uuid(i18n.__('validation.tag_id_invalid_format')),
});

export const createTagSchema = z.object({
  name: z
    .string()
    .min(1, i18n.__('validation.tag_name_required'))
    .max(255, i18n.__('validation.tag_name_max_length')),
});

export const updateTagSchema = createTagSchema.partial(); // All fields optional for updates

export type CreateTagInput = z.infer<typeof createTagSchema>;
export type UpdateTagInput = z.infer<typeof updateTagSchema>;
