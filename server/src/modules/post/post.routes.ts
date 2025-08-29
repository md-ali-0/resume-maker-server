import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfProtection } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { PostController } from './post.controller';
import {
    authorIdSchema,
    createPostSchema,
    postIdSchema,
    postQuerySchema,
    updatePostSchema
} from './post.validation';

export class PostRoutes {
  public router: Router;
  private postController: PostController;

  constructor() {
    this.router = Router();
    this.postController = new PostController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes (no authentication required)
    this.router.get(
      '/',
      cacheMiddleware(60), // Cache for 60 seconds
      this.postController.getAll,
    );

    this.router.get(
      '/search/:query',
      cacheMiddleware(60), // Cache for 60 seconds
      this.postController.search,
    );

    this.router.get(
      '/advanced-search',
      cacheMiddleware(60), // Cache for 60 seconds
      this.postController.advancedSearch,
    );

    this.router.get(
      '/author/:authorId',
      cacheMiddleware(60), // Cache for 60 seconds
      validate(authorIdSchema, 'params'),
      validate(postQuerySchema, 'query'),
      this.postController.getPostsByAuthor,
    );

    this.router.get(
      '/trending',
      cacheMiddleware(30), // Cache for 30 seconds (trending changes frequently)
      validate(postQuerySchema, 'query'),
      this.postController.getTrendingPosts,
    );

    this.router.get(
      '/featured',
      cacheMiddleware(60), // Cache for 60 seconds
      validate(postQuerySchema, 'query'),
      this.postController.getFeaturedPosts,
    );

    this.router.get(
      '/slug/:slug',
      cacheMiddleware(60), // Cache for 60 seconds
      this.postController.getBySlug,
    );

    this.router.get(
      '/:id',
      cacheMiddleware(60), // Cache for 60 seconds
      validate(postIdSchema, 'params'),
      this.postController.getById,
    );

    this.router.post('/:id/view', this.postController.incrementViewCount);

    // Protected routes (authentication required)
    this.router.use(authenticate);

    // Create post
    this.router.post(
      '/',
      csrfProtection as any,
      authorizePermissions('post:create'),
      validate(createPostSchema, 'body'),
      this.postController.create,
    );

    // Update post
    this.router.put(
      '/:id',
      csrfProtection as any,
      authorizePermissions('post:update'),
      validate(postIdSchema, 'params'),
      validate(updatePostSchema, 'body'),
      this.postController.update,
    );

    // Soft delete post
    this.router.delete(
      '/:id',
      csrfProtection as any,
      authorizePermissions('post:delete'),
      validate(postIdSchema, 'params'),
      this.postController.softDelete,
    );

    // Restore post (admin only)
    this.router.patch(
      '/:id/restore',
      csrfProtection as any,
      authorizePermissions('post:restore'),
      validate(postIdSchema, 'params'),
      this.postController.restore,
    );

    // Approve post (moderator/admin only)
    this.router.patch(
      '/:id/approve',
      csrfProtection as any,
      authorizePermissions('post:approve'),
      validate(postIdSchema, 'params'),
      this.postController.approve,
    );

    // Reject post (moderator/admin only)
    this.router.patch(
      '/:id/reject',
      csrfProtection as any,
      authorizePermissions('post:reject'),
      validate(postIdSchema, 'params'),
      this.postController.reject,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
