import i18n from '@config/i18n-compat';
import { z } from 'zod';

export const commentIdSchema = z.object({
  id: z.string().uuid(i18n.__('validation.comment_id_invalid_format')),
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .min(1, i18n.__('validation.comment_content_required'))
    .max(2000, i18n.__('validation.comment_content_max_length')),
  postId: z.string().uuid(i18n.__('validation.post_id_invalid_format')),
  parentCommentId: z
    .string()
    .uuid(i18n.__('validation.parent_comment_id_invalid_format'))
    .optional()
    .nullable(),
});

export const updateCommentSchema = z
  .object({
    content: z
      .string()
      .min(1, i18n.__('validation.comment_content_required'))
      .max(2000, i18n.__('validation.comment_content_max_length')),
  })
  .partial(); // Make content optional for partial updates

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type UpdateCommentInput = z.infer<typeof updateCommentSchema>;
