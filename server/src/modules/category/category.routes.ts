import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfErrorHandler, csrfProtection, setCsrfToken } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { CategoryController } from './category.controller';
import {
  categoryIdSchema,
  createCategorySchema,
  updateCategorySchema,
} from './category.validation';

export class CategoryRoutes {
  public router: Router;
  private categoryController: CategoryController;

  constructor() {
    this.router = Router();
    this.categoryController = new CategoryController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes
    this.router.get('/', cacheMiddleware(60), this.categoryController.getAll);
    this.router.get(
      '/:id',
      validate(categoryIdSchema, 'params'),
      cacheMiddleware(60),
      this.categoryController.getById,
    );

    // Routes below require authentication and specific permissions
    this.router.use(authenticate);

    // Apply CSRF protection to routes that modify data
    this.router.use(csrfProtection as any);
    this.router.use(setCsrfToken);
    this.router.use(csrfErrorHandler);

    // Create Category
    this.router.post(
      '/',
      authorizePermissions('category:manage'),
      validate(createCategorySchema, 'body'),
      this.categoryController.createCategory,
    );

    // Update Category
    this.router.put(
      '/:id',
      authorizePermissions('category:manage'),
      validate(categoryIdSchema, 'params'),
      validate(updateCategorySchema, 'body'),
      this.categoryController.updateCategory,
    );

    // Delete Category
    this.router.delete(
      '/:id',
      authorizePermissions('category:manage'),
      validate(categoryIdSchema, 'params'),
      this.categoryController.deleteCategory,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
