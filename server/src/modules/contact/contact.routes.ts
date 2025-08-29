import { authenticate, authorizePermissions } from '@middlewares/auth.middleware';
import { cacheMiddleware } from '@middlewares/cache.middleware';
import { csrfProtection } from '@middlewares/csrf.middleware';
import { validate } from '@middlewares/validation.middleware';
import { Router } from 'express';
import { ContactController } from './contact.controller';
import {
    contactIdSchema,
    contactQuerySchema,
    createContactSchema,
    replyContactSchema,
    updateContactSchema,
} from './contact.validation';

export class ContactRoutes {
  public router: Router;
  private contactController: ContactController;

  constructor() {
    this.router = Router();
    this.contactController = new ContactController();
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Public routes (no authentication required)
    this.router.post(
      '/submit',
      csrfProtection as any,
      validate(createContactSchema, 'body'),
      this.contactController.submitContact,
    );

    // Admin routes (admin permissions required)
    this.router.use(authenticate);

    // Get all contacts
    this.router.get(
      '/',
      authorizePermissions('contact:read'),
      cacheMiddleware(30), // Cache for 30 seconds
      validate(contactQuerySchema, 'query'),
      this.contactController.getAllContacts,
    );

    // Get contact statistics
    this.router.get(
      '/statistics',
      authorizePermissions('contact:read'),
      cacheMiddleware(60), // Cache for 60 seconds
      this.contactController.getStatistics,
    );

    // Export contacts
    this.router.get(
      '/export',
      authorizePermissions('contact:export'),
      validate(contactQuerySchema, 'query'),
      this.contactController.exportContacts,
    );

    // Get contact by ID
    this.router.get(
      '/:id',
      authorizePermissions('contact:read'),
      cacheMiddleware(60), // Cache for 60 seconds
      validate(contactIdSchema, 'params'),
      this.contactController.getContactById,
    );

    // Update contact
    this.router.put(
      '/:id',
      authorizePermissions('contact:update'),
      csrfProtection as any,
      validate(contactIdSchema, 'params'),
      validate(updateContactSchema, 'body'),
      this.contactController.updateContact,
    );

    // Reply to contact
    this.router.post(
      '/:id/reply',
      authorizePermissions('contact:reply'),
      csrfProtection as any,
      validate(contactIdSchema, 'params'),
      validate(replyContactSchema, 'body'),
      this.contactController.replyToContact,
    );

    // Mark contact as read
    this.router.patch(
      '/:id/read',
      authorizePermissions('contact:update'),
      csrfProtection as any,
      validate(contactIdSchema, 'params'),
      this.contactController.markAsRead,
    );

    // Close contact
    this.router.patch(
      '/:id/close',
      authorizePermissions('contact:update'),
      csrfProtection as any,
      validate(contactIdSchema, 'params'),
      this.contactController.closeContact,
    );
  }

  public getRouter(): Router {
    return this.router;
  }
} 