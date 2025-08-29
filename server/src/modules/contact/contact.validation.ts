import i18n from "@config/i18n-compat"
import { z } from "zod"

export const contactIdSchema = z.object({
  id: z.string().uuid(i18n.__("validation.contact_id_invalid_format")),
})

export const createContactSchema = z.object({
  name: z
    .string()
    .min(1, i18n.__("validation.name_required"))
    .max(100, i18n.__("validation.name_max_length")),
  email: z
    .string()
    .email(i18n.__("validation.email_invalid_format"))
    .min(1, i18n.__("validation.email_required")),
  subject: z
    .string()
    .min(1, i18n.__("validation.subject_required"))
    .max(200, i18n.__("validation.subject_max_length")),
  message: z
    .string()
    .min(10, i18n.__("validation.message_min_length"))
    .max(2000, i18n.__("validation.message_max_length")),
  phone: z
    .string()
    .max(20, i18n.__("validation.phone_max_length"))
    .optional(),
  company: z
    .string()
    .max(100, i18n.__("validation.company_max_length"))
    .optional(),
  category: z
    .enum(['general', 'support', 'sales', 'feedback', 'bug', 'feature'])
    .default('general'),
  source: z
    .string()
    .max(100, i18n.__("validation.source_max_length"))
    .optional(),
})

export const updateContactSchema = z.object({
  status: z
    .enum(['new', 'read', 'replied', 'closed'])
    .optional(),
  priority: z
    .enum(['low', 'normal', 'high', 'urgent'])
    .optional(),
  adminNotes: z
    .string()
    .max(1000, i18n.__("validation.admin_notes_max_length"))
    .optional(),
})

export const replyContactSchema = z.object({
  replyMessage: z
    .string()
    .min(1, i18n.__("validation.reply_message_required"))
    .max(2000, i18n.__("validation.reply_message_max_length")),
  adminNotes: z
    .string()
    .max(1000, i18n.__("validation.admin_notes_max_length"))
    .optional(),
})

export const contactQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().min(1)).optional(),
  limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  status: z.enum(['new', 'read', 'replied', 'closed']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  category: z.enum(['general', 'support', 'sales', 'feedback', 'bug', 'feature']).optional(),
  search: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
})

export type CreateContactInput = z.infer<typeof createContactSchema>
export type UpdateContactInput = z.infer<typeof updateContactSchema>
export type ReplyContactInput = z.infer<typeof replyContactSchema> 