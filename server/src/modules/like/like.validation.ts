import i18n from '@config/i18n-compat';
import { z } from 'zod';

export const createLikeSchema = z.object({
  postId: z.string().uuid(i18n.__('validation.post_id_invalid_format')),
});

export const deleteLikeSchema = z.object({
  postId: z.string().uuid(i18n.__('validation.post_id_invalid_format')),
});

export type CreateLikeInput = z.infer<typeof createLikeSchema>;
