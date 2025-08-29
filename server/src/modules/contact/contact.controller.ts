import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { errorResponse, paginatedResponse, successResponse } from '@core/response.util';
import type { Contact } from '@prisma/client';
import type { Request, Response } from 'express';
import { ContactService } from './contact.service';
import {
    createContactSchema,
    replyContactSchema,
    updateContactSchema
} from './contact.validation';

export class ContactController extends BaseController<Contact> {
  private contactService: ContactService;

  constructor() {
    const contactService = new ContactService();
    super(contactService);
    this.contactService = contactService;
  }

  /**
   * Submit contact form (public endpoint).
   */
  submitContact = this.catchAsync(async (req: Request, res: Response) => {
    const validatedData = createContactSchema.parse(req.body);

    const contact = await this.contactService.submitContact(
      validatedData,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('contact.submit_success'), contact, 201);
  });

  /**
   * Get all contacts (admin only).
   */
  getAllContacts = this.catchAsync(async (req: Request, res: Response) => {
    const { 
      page, 
      limit, 
      sortBy, 
      sortOrder, 
      status, 
      priority, 
      category, 
      search, 
      dateFrom, 
      dateTo 
    } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      status: status as string,
      priority: priority as string,
      category: category as string,
      search: search as string,
      dateFrom: dateFrom as string,
      dateTo: dateTo as string,
    };

    const result = await this.contactService.getAllContacts(filters);

    paginatedResponse(res, i18n.__('contact.retrieve_all_success'), result);
  });

  /**
   * Get contact by ID (admin only).
   */
  getContactById = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    const contact = await this.contactService.getContactById(id);

    successResponse(res, i18n.__('contact.retrieve_single_success'), contact);
  });

  /**
   * Update contact (admin only).
   */
  updateContact = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const validatedData = updateContactSchema.parse(req.body);

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const contact = await this.contactService.updateContact(
      id,
      validatedData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('contact.update_success'), contact);
  });

  /**
   * Reply to contact (admin only).
   */
  replyToContact = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const validatedData = replyContactSchema.parse(req.body);

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const contact = await this.contactService.replyToContact(
      id,
      validatedData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('contact.reply_success'), contact);
  });

  /**
   * Get contact statistics (admin only).
   */
  getStatistics = this.catchAsync(async (req: Request, res: Response) => {
    const statistics = await this.contactService.getStatistics();

    successResponse(res, i18n.__('contact.statistics_success'), statistics);
  });

  /**
   * Export contacts (admin only).
   */
  exportContacts = this.catchAsync(async (req: Request, res: Response) => {
    const { 
      status, 
      priority, 
      category, 
      search, 
      dateFrom, 
      dateTo 
    } = req.query as any;

    const filters = {
      status: status as string,
      priority: priority as string,
      category: category as string,
      search: search as string,
      dateFrom: dateFrom as string,
      dateTo: dateTo as string,
    };

    const contacts = await this.contactService.exportContacts(filters);

    successResponse(res, i18n.__('contact.export_success'), contacts);
  });

  /**
   * Mark contact as read (admin only).
   */
  markAsRead = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const contact = await this.contactService.markAsRead(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('contact.mark_read_success'), contact);
  });

  /**
   * Close contact (admin only).
   */
  closeContact = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const contact = await this.contactService.closeContact(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, i18n.__('contact.close_success'), contact);
  });
} 