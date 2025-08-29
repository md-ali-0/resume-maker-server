import i18n from "@config/i18n-compat"
import { z } from "zod"

export const newsletterIdSchema = z.object({
  id: z.string().uuid(i18n.__("validation.newsletter_id_invalid_format")),
})

export const subscribeNewsletterSchema = z.object({
  email: z
    .string()
    .email(i18n.__("validation.email_invalid_format"))
    .min(1, i18n.__("validation.email_required")),
  firstName: z
    .string()
    .min(1, i18n.__("validation.first_name_required"))
    .max(50, i18n.__("validation.first_name_max_length"))
    .optional(),
  lastName: z
    .string()
    .min(1, i18n.__("validation.last_name_required"))
    .max(50, i18n.__("validation.last_name_max_length"))
    .optional(),
  source: z
    .string()
    .max(100, i18n.__("validation.source_max_length"))
    .optional(),
  preferences: z
    .object({
      weeklyDigest: z.boolean().optional(),
      breakingNews: z.boolean().optional(),
      featuredPosts: z.boolean().optional(),
      authorUpdates: z.boolean().optional(),
    })
    .optional(),
})

export const updateNewsletterSchema = z.object({
  firstName: z
    .string()
    .min(1, i18n.__("validation.first_name_required"))
    .max(50, i18n.__("validation.first_name_max_length"))
    .optional(),
  lastName: z
    .string()
    .min(1, i18n.__("validation.last_name_required"))
    .max(50, i18n.__("validation.last_name_max_length"))
    .optional(),
  preferences: z
    .object({
      weeklyDigest: z.boolean().optional(),
      breakingNews: z.boolean().optional(),
      featuredPosts: z.boolean().optional(),
      authorUpdates: z.boolean().optional(),
    })
    .optional(),
})

export const unsubscribeNewsletterSchema = z.object({
  email: z
    .string()
    .email(i18n.__("validation.email_invalid_format"))
    .min(1, i18n.__("validation.email_required")),
  reason: z
    .string()
    .max(500, i18n.__("validation.reason_max_length"))
    .optional(),
})

export const newsletterQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().min(1)).optional(),
  limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  isActive: z.string().transform(val => val === 'true').optional(),
  search: z.string().optional(),
})

export type SubscribeNewsletterInput = z.infer<typeof subscribeNewsletterSchema>
export type UpdateNewsletterInput = z.infer<typeof updateNewsletterSchema>
export type UnsubscribeNewsletterInput = z.infer<typeof unsubscribeNewsletterSchema> 