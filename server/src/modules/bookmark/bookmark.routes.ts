import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfErrorHandler, csrfProtection, setCsrfToken } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { RequestHandler, Router } from 'express';
import { BookmarkController } from './bookmark.controller';
import { createBookmarkSchema, deleteBookmarkSchema } from './bookmark.validation';

export class BookmarkRoutes {
  public router: Router;
  private bookmarkController: BookmarkController;

  constructor() {
    this.router = Router();
    this.bookmarkController = new BookmarkController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // All routes below require authentication
    this.router.use(authenticate);

    // Apply CSRF protection to routes that modify data
    this.router.use(csrfProtection as unknown as RequestHandler);
    this.router.use(setCsrfToken);
    this.router.use(csrfErrorHandler);

    // Get all bookmarks for the authenticated user
    this.router.get(
      '/',
      authorizePermissions('post:read'), // Reading bookmarks implies reading posts
      cacheMiddleware(60), // Cache for 60 seconds
      this.bookmarkController.getAllBookmarks,
    );

    // Create Bookmark
    this.router.post(
      '/',
      authorizePermissions('post:read'), // Bookmarking a post requires read permission on posts
      validate(createBookmarkSchema, 'body'),
      this.bookmarkController.createBookmark,
    );

    // Delete Bookmark
    this.router.delete(
      '/',
      authorizePermissions('post:read'), // Unbookmarking a post requires read permission on posts
      validate(deleteBookmarkSchema, 'query'),
      this.bookmarkController.deleteBookmark,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
