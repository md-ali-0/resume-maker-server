import { z } from 'zod';

export const postIdSchema = z.object({
  postId: z.string().uuid('Invalid post ID format'),
});

// Assuming there is additional code to be added here
// /** rest of code here **/

export const CreateBookmarkInput = z.object({
  postId: z.string().uuid('Invalid post ID format'),
});

export const createBookmarkSchema = z.object({
  body: z.object({
    postId: z.string().uuid('Invalid post ID format'),
  }),
});

export const deleteBookmarkSchema = z.object({
  params: z.object({
    bookmarkId: z.string().uuid('Invalid bookmark ID format'),
  }),
});
