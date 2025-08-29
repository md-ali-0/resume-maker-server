import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfErrorHandler, csrfProtection, setCsrfToken } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { CommentController } from './comment.controller';
import { commentIdSchema, createCommentSchema, updateCommentSchema } from './comment.validation';

export class CommentRoutes {
  public router: Router;
  private commentController: CommentController;

  constructor() {
    this.router = Router();
    this.commentController = new CommentController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes (reading comments)
    this.router.get('/', cacheMiddleware(60), this.commentController.getAllComments);
    this.router.get(
      '/:id',
      validate(commentIdSchema, 'params'),
      cacheMiddleware(60),
      this.commentController.getById,
    );

    // Routes below require authentication
    this.router.use(authenticate);

    // Apply CSRF protection to routes that modify data
    this.router.use(csrfProtection as any);
    this.router.use(setCsrfToken);
    this.router.use(csrfErrorHandler);

    // Create Comment
    this.router.post(
      '/',
      authorizePermissions('comment:create'),
      validate(createCommentSchema, 'body'),
      this.commentController.createComment,
    );

    // Update Comment
    this.router.put(
      '/:id',
      authorizePermissions(['comment:update', 'comment:moderate']), // Author or moderator can update
      validate(commentIdSchema, 'params'),
      validate(updateCommentSchema, 'body'),
      this.commentController.updateComment,
    );

    // Soft Delete Comment
    this.router.delete(
      '/:id',
      authorizePermissions(['comment:delete', 'comment:moderate']), // Author or moderator can delete
      validate(commentIdSchema, 'params'),
      this.commentController.softDeleteComment,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
