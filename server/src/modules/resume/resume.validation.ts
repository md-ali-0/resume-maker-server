import { z } from 'zod';
import { NotFoundError, UnauthorizedError, BadRequestError } from '@core/error.classes';

/**
 * Validation schema for creating a resume
 */
export const createResumeSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  templateId: z.string().optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE', 'UNLISTED']).optional(),
  seoTitle: z.string().max(100, 'SEO title must be less than 100 characters').optional(),
  seoDescription: z.string().max(200, 'SEO description must be less than 200 characters').optional(),
});

/**
 * Validation schema for updating a resume
 */
export const updateResumeSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100, 'Title must be less than 100 characters').optional(),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  templateId: z.string().optional(),
  visibility: z.enum(['PUBLIC', 'PRIVATE', 'UNLISTED']).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  seoTitle: z.string().max(100, 'SEO title must be less than 100 characters').optional(),
  seoDescription: z.string().max(200, 'SEO description must be less than 200 characters').optional(),
});

/**
 * Validation schema for resume sections
 */
export const createSectionSchema = z.object({
  type: z.enum(['HEADER', 'SUMMARY', 'EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS', 'CERTIFICATIONS', 'LANGUAGES', 'INTERESTS', 'REFERENCES']),
  title: z.string().max(100, 'Section title must be less than 100 characters').optional(),
  content: z.string().optional(),
  order: z.number().int().nonnegative(),
  isHidden: z.boolean().optional(),
  data: z.record(z.any()).optional(),
});

/**
 * Validation schema for updating resume sections
 */
export const updateSectionSchema = z.object({
  type: z.enum(['HEADER', 'SUMMARY', 'EXPERIENCE', 'EDUCATION', 'SKILLS', 'PROJECTS', 'CERTIFICATIONS', 'LANGUAGES', 'INTERESTS', 'REFERENCES']).optional(),
  title: z.string().max(100, 'Section title must be less than 100 characters').optional(),
  content: z.string().optional(),
  order: z.number().int().nonnegative().optional(),
  isHidden: z.boolean().optional(),
  data: z.record(z.any()).optional(),
});

// Types
export type CreateResumeInput = z.infer<typeof createResumeSchema>;
export type UpdateResumeInput = z.infer<typeof updateResumeSchema>;
export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;