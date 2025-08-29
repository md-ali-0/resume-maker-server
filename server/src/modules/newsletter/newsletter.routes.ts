import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfProtection } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { NewsletterController } from './newsletter.controller';
import {
    newsletterIdSchema,
    newsletterQuerySchema,
    subscribeNewsletterSchema,
    unsubscribeNewsletterSchema,
    updateNewsletterSchema,
} from './newsletter.validation';

export class NewsletterRoutes {
  public router: Router;
  private newsletterController: NewsletterController;

  constructor() {
    this.router = Router();
    this.newsletterController = new NewsletterController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes (no authentication required)
    this.router.post(
      '/subscribe',
      csrfProtection as any,
      validate(subscribeNewsletterSchema, 'body'),
      this.newsletterController.subscribe,
    );

    this.router.post(
      '/unsubscribe',
      csrfProtection as any,
      validate(unsubscribeNewsletterSchema, 'body'),
      this.newsletterController.unsubscribe,
    );

    this.router.get(
      '/email/:email',
      cacheMiddleware(60), // Cache for 60 seconds
      this.newsletterController.getByEmail,
    );

    // Protected routes (authentication required)
    this.router.use(authenticate);

    // Update preferences (user can update their own subscription)
    this.router.put(
      '/preferences/:email',
      csrfProtection as any,
      validate(updateNewsletterSchema, 'body'),
      this.newsletterController.updatePreferences,
    );

    // Admin routes (admin permissions required)
    this.router.get(
      '/',
      authorizePermissions('newsletter:read'),
      cacheMiddleware(30), // Cache for 30 seconds
      validate(newsletterQuerySchema, 'query'),
      this.newsletterController.getAllSubscriptions,
    );

    this.router.get(
      '/statistics',
      authorizePermissions('newsletter:read'),
      cacheMiddleware(60), // Cache for 60 seconds
      this.newsletterController.getStatistics,
    );

    this.router.get(
      '/export',
      authorizePermissions('newsletter:export'),
      validate(newsletterQuerySchema, 'query'),
      this.newsletterController.exportSubscribers,
    );

    this.router.get(
      '/:id',
      authorizePermissions('newsletter:read'),
      cacheMiddleware(60), // Cache for 60 seconds
      validate(newsletterIdSchema, 'params'),
      this.newsletterController.getById,
    );

    this.router.delete(
      '/:id',
      authorizePermissions('newsletter:delete'),
      csrfProtection as any,
      validate(newsletterIdSchema, 'params'),
      this.newsletterController.softDelete,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
} 