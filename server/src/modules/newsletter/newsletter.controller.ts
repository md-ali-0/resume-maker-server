import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { errorResponse, paginatedResponse, successResponse } from '@core/response.util';
import type { Newsletter } from '@prisma/client';
import type { Request, Response } from 'express';
import { NewsletterService } from './newsletter.service';
import {
    subscribeNewsletterSchema,
    unsubscribeNewsletterSchema,
    updateNewsletterSchema
} from './newsletter.validation';

export class NewsletterController extends BaseController<Newsletter> {
  private newsletterService: NewsletterService;

  constructor() {
    const newsletterService = new NewsletterService();
    super(newsletterService);
    this.newsletterService = newsletterService;
  }

  /**
   * Subscribe to newsletter.
   */
  subscribe = this.catchAsync(async (req: Request, res: Response) => {
    const validatedData = subscribeNewsletterSchema.parse(req.body);

    const subscription = await this.newsletterService.subscribe(
      validatedData,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('newsletter.subscribe_success'), subscription, 201);
  });

  /**
   * Unsubscribe from newsletter.
   */
  unsubscribe = this.catchAsync(async (req: Request, res: Response) => {
    const validatedData = unsubscribeNewsletterSchema.parse(req.body);

    const subscription = await this.newsletterService.unsubscribe(
      validatedData,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('newsletter.unsubscribe_success'), subscription);
  });

  /**
   * Update newsletter preferences.
   */
  updatePreferences = this.catchAsync(async (req: Request, res: Response) => {
    const { email } = req.params;
    const validatedData = updateNewsletterSchema.parse(req.body);

    const subscription = await this.newsletterService.updatePreferences(
      email,
      validatedData,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('newsletter.update_success'), subscription);
  });

  /**
   * Get all newsletter subscriptions (admin only).
   */
  getAllSubscriptions = this.catchAsync(async (req: Request, res: Response) => {
    const { page, limit, sortBy, sortOrder, isActive, search } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined,
      search: search as string,
    };

    const result = await this.newsletterService.getAllSubscriptions(filters);

    paginatedResponse(res, i18n.__('newsletter.retrieve_all_success'), result);
  });

  /**
   * Get subscription by email.
   */
  getByEmail = this.catchAsync(async (req: Request, res: Response) => {
    const { email } = req.params;

    const subscription = await this.newsletterService.getByEmail(email);

    successResponse(res, i18n.__('newsletter.retrieve_single_success'), subscription);
  });

  /**
   * Get newsletter statistics (admin only).
   */
  getStatistics = this.catchAsync(async (req: Request, res: Response) => {
    const statistics = await this.newsletterService.getStatistics();

    successResponse(res, i18n.__('newsletter.statistics_success'), statistics);
  });

  /**
   * Soft delete a newsletter subscription (admin only).
   */
  softDelete = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const subscription = await this.newsletterService.softDelete(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('newsletter.delete_success'), subscription);
  });

  /**
   * Export newsletter subscribers (admin only).
   */
  exportSubscribers = this.catchAsync(async (req: Request, res: Response) => {
    const { isActive } = req.query as any;

    const subscribers = await this.newsletterService.exportSubscribers(
      isActive === 'true' ? true : isActive === 'false' ? false : undefined,
    );

    successResponse(res, i18n.__('newsletter.export_success'), subscribers);
  });

  /**
   * Get subscription by ID (admin only).
   */
  getById = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    const subscription = await this.newsletterService.getById(id);

    successResponse(res, i18n.__('newsletter.retrieve_single_success'), subscription);
  });
} 