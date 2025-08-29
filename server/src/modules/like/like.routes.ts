import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { csrfErrorHandler, csrfProtection, setCsrfToken } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { LikeController } from './like.controller';
import { createLikeSchema, deleteLikeSchema } from './like.validation';

export class LikeRoutes {
  public router: Router;
  private likeController: LikeController;

  constructor() {
    this.router = Router();
    this.likeController = new LikeController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // All routes below require authentication
    this.router.use(authenticate);

    // Apply CSRF protection to routes that modify data
    this.router.use(csrfProtection as any);
    this.router.use(setCsrfToken);
    this.router.use(csrfErrorHandler);

    // Create Like
    this.router.post(
      '/',
      authorizePermissions('post:read'), // Liking a post requires read permission on posts
      validate(createLikeSchema, 'body'),
      this.likeController.createLike,
    );

    // Delete Like
    this.router.delete(
      '/',
      authorizePermissions('post:read'), // Unliking a post requires read permission on posts
      validate(deleteLikeSchema, 'query'),
      this.likeController.deleteLike,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
