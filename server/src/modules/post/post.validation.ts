import i18n from "@config/i18n-compat"
import { PostStatus } from "@prisma/client"
import { z } from "zod"

export const postIdSchema = z.object({
  id: z.string().uuid(i18n.__("validation.post_id_invalid_format")),
})

export const authorIdSchema = z.object({
  authorId: z.string().uuid(i18n.__("validation.author_id_invalid_format")),
})

export const timePeriodSchema = z.object({
  timePeriod: z.enum(['day', 'week', 'month']).optional(),
})

export const postQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().min(1)).optional(),
  limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  includeDeleted: z.string().transform(val => val === 'true').optional(),
  timePeriod: z.enum(['day', 'week', 'month']).optional(),
})

export const createPostSchema = z
  .object({
    title: z
      .string()
      .min(1, i18n.__("validation.post_title_required"))
      .max(255, i18n.__("validation.post_title_max_length")),
    content: z.string().min(1, i18n.__("validation.post_content_required")),
    status: z.nativeEnum(PostStatus).default(PostStatus.DRAFT),
    publishedAt: z.string().datetime(i18n.__("validation.post_published_at_invalid_format")).optional().nullable(),
    categoryId: z.string().uuid(i18n.__("validation.category_id_invalid_format")).optional().nullable(),
    seriesId: z.string().uuid(i18n.__("validation.series_id_invalid_format")).optional().nullable(),
    featuredImageId: z.string().uuid(i18n.__("validation.file_id_invalid_format")).optional().nullable(),
    tagIds: z.array(z.string().uuid(i18n.__("validation.tag_id_invalid_format"))).optional(),
    metaTitle: z.string().max(255, i18n.__("validation.meta_title_max_length")).optional().nullable(),
    metaDescription: z.string().max(500, i18n.__("validation.meta_description_max_length")).optional().nullable(),
    canonicalUrl: z
      .string()
      .url(i18n.__("validation.canonical_url_invalid_format"))
      .max(2048, i18n.__("validation.canonical_url_max_length"))
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.status === PostStatus.SCHEDULED && !data.publishedAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: i18n.__("validation.post_published_at_required_for_scheduled"),
        path: ["publishedAt"],
      })
    }
    if (data.publishedAt && new Date(data.publishedAt) < new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: i18n.__("validation.post_published_at_future"),
        path: ["publishedAt"],
      })
    }
  })

export const updatePostSchema = z.object({
  title: z
    .string()
    .min(1, i18n.__("validation.post_title_required"))
    .max(255, i18n.__("validation.post_title_max_length"))
    .optional(),
  content: z.string().min(1, i18n.__("validation.post_content_required")).optional(),
  status: z.nativeEnum(PostStatus).optional(),
  publishedAt: z.string().datetime(i18n.__("validation.post_published_at_invalid_format")).optional().nullable(),
  categoryId: z.string().uuid(i18n.__("validation.category_id_invalid_format")).optional().nullable(),
  seriesId: z.string().uuid(i18n.__("validation.series_id_invalid_format")).optional().nullable(),
  featuredImageId: z.string().uuid(i18n.__("validation.file_id_invalid_format")).optional().nullable(),
  tagIds: z.array(z.string().uuid(i18n.__("validation.tag_id_invalid_format"))).optional(),
  metaTitle: z.string().max(255, i18n.__("validation.meta_title_max_length")).optional().nullable(),
  metaDescription: z.string().max(500, i18n.__("validation.meta_description_max_length")).optional().nullable(),
  canonicalUrl: z
    .string()
    .url(i18n.__("validation.canonical_url_invalid_format"))
    .max(2048, i18n.__("validation.canonical_url_max_length"))
    .optional()
    .nullable(),
}).superRefine((data, ctx) => {
  if (data.status === PostStatus.SCHEDULED && !data.publishedAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: i18n.__("validation.post_published_at_required_for_scheduled"),
      path: ["publishedAt"],
    })
  }
  if (data.publishedAt && new Date(data.publishedAt) < new Date()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: i18n.__("validation.post_published_at_future"),
      path: ["publishedAt"],
    })
  }
})

export type CreatePostInput = z.infer<typeof createPostSchema>
export type UpdatePostInput = z.infer<typeof updatePostSchema>
