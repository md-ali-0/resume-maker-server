import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfErrorHandler, csrfProtection, setCsrfToken } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { SeriesController } from './series.controller';
import { createSeriesSchema, seriesIdSchema, updateSeriesSchema } from './series.validation';

export class SeriesRoutes {
  public router: Router;
  private seriesController: SeriesController;

  constructor() {
    this.router = Router();
    this.seriesController = new SeriesController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes
    this.router.get('/', cacheMiddleware(60), this.seriesController.getAll);
    this.router.get(
      '/:id',
      validate(seriesIdSchema, 'params'),
      cacheMiddleware(60),
      this.seriesController.getById,
    );

    // Routes below require authentication and specific permissions
    this.router.use(authenticate);

    // Apply CSRF protection to routes that modify data
    this.router.use(csrfProtection as any);
    this.router.use(setCsrfToken);
    this.router.use(csrfErrorHandler);

    // Create Series
    this.router.post(
      '/',
      authorizePermissions('series:manage'),
      validate(createSeriesSchema, 'body'),
      this.seriesController.createSeries,
    );

    // Update Series
    this.router.put(
      '/:id',
      authorizePermissions('series:manage'),
      validate(seriesIdSchema, 'params'),
      validate(updateSeriesSchema, 'body'),
      this.seriesController.updateSeries,
    );

    // Delete Series
    this.router.delete(
      '/:id',
      authorizePermissions('series:manage'),
      validate(seriesIdSchema, 'params'),
      this.seriesController.deleteSeries,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
}
