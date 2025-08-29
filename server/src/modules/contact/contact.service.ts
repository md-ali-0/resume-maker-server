import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import { Contact, Prisma } from '@prisma/client';
import { EmailService } from '@services/email.service';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { CreateContactInput, ReplyContactInput, UpdateContactInput } from './contact.validation';

interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

interface ContactFilters {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  status?: string;
  priority?: string;
  category?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export class ContactService extends BaseService<Contact> {
  private auditLogUtil: AuditLogUtil;
  private emailService: EmailService;

  constructor() {
    super(prisma.contact);
    this.auditLogUtil = new AuditLogUtil();
    this.emailService = new EmailService();
  }

  /**
   * Submit a contact form - saves to database AND sends email to admin.
   * @param data Contact form data.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created contact record.
   */
  async submitContact(
    data: CreateContactInput,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Contact> {
    // 1. Save to database first
    const contact = await prisma.contact.create({
      data: {
        ...data,
        ipAddress,
        userAgent,
      },
    });

    // 2. Send email notification to admin (async - don't wait for it)
    this.sendContactNotificationToAdmin(contact).catch(error => {
      console.error('Failed to send contact notification email:', error);
      // Don't throw error - we still want to save the contact even if email fails
    });

    // 3. Send confirmation email to user (async)
    this.sendContactConfirmationToUser(contact).catch(error => {
      console.error('Failed to send contact confirmation email:', error);
    });

    // 4. Audit log
    await this.auditLogUtil.logAudit(
      'contact',
      contact.id,
      'CREATE',
      null,
      contact,
      null,
      ipAddress,
      userAgent,
    );

    // 5. Clear cache
    await clearCache(`/api/v1/contacts*`);

    return contact;
  }

  /**
   * Send contact notification email to admin.
   * @param contact Contact record.
   */
  private async sendContactNotificationToAdmin(contact: Contact): Promise<void> {
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@shasthokotha.com';
    
    const emailData = {
      to: adminEmail,
      subject: `New Contact Form Submission: ${contact.subject}`,
      template: 'contact-notification',
      context: {
        contactName: contact.name,
        contactEmail: contact.email,
        contactSubject: contact.subject,
        contactMessage: contact.message,
        contactPhone: contact.phone || 'Not provided',
        contactCompany: contact.company || 'Not provided',
        contactCategory: contact.category,
        contactPriority: contact.priority,
        contactDate: contact.createdAt.toLocaleString(),
        contactId: contact.id,
        adminDashboardUrl: `${process.env.FRONTEND_URL}/admin/contacts/${contact.id}`,
      },
    };

    await this.emailService.sendEmail(emailData);
  }

  /**
   * Send confirmation email to user.
   * @param contact Contact record.
   */
  private async sendContactConfirmationToUser(contact: Contact): Promise<void> {
    const emailData = {
      to: contact.email,
      subject: `Thank you for contacting us - ${contact.subject}`,
      template: 'contact-confirmation',
      context: {
        contactName: contact.name,
        contactSubject: contact.subject,
        contactMessage: contact.message,
        contactDate: contact.createdAt.toLocaleString(),
        contactId: contact.id,
        estimatedResponseTime: '24-48 hours',
        supportEmail: process.env.SUPPORT_EMAIL || 'support@shasthokotha.com',
      },
    };

    await this.emailService.sendEmail(emailData);
  }

  /**
   * Reply to a contact and send email to user.
   * @param id Contact ID.
   * @param data Reply data.
   * @param adminId Admin user ID.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated contact record.
   */
  async replyToContact(
    id: string,
    data: ReplyContactInput,
    adminId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Contact> {
    const contact = await prisma.contact.findUnique({
      where: { id },
    });

    if (!contact) {
      throw new NotFoundError(
        i18n.__('contact.not_found', { id }),
        'contact.not_found',
        { id }
      );
    }

    // Update contact status
    const updatedContact = await prisma.contact.update({
      where: { id },
      data: {
        status: 'replied',
        repliedAt: new Date(),
        repliedBy: adminId,
        adminNotes: data.adminNotes,
      },
    });

    // Send reply email to user (async)
    this.sendContactReplyToUser(contact, data.replyMessage, adminId).catch(error => {
      console.error('Failed to send contact reply email:', error);
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'contact',
      id,
      'REPLY',
      contact,
      updatedContact,
      adminId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/contacts*`);

    return updatedContact;
  }

  /**
   * Send reply email to user.
   * @param contact Contact record.
   * @param replyMessage Admin's reply message.
   * @param adminId Admin user ID.
   */
  private async sendContactReplyToUser(
    contact: Contact,
    replyMessage: string,
    adminId: string,
  ): Promise<void> {
    // Get admin user details
    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { name: true, email: true },
    });

    const emailData = {
      to: contact.email,
      subject: `Re: ${contact.subject}`,
      template: 'contact-reply',
      context: {
        contactName: contact.name,
        originalSubject: contact.subject,
        originalMessage: contact.message,
        replyMessage,
        adminName: admin?.name || 'Support Team',
        adminEmail: admin?.email || 'support@shasthokotha.com',
        replyDate: new Date().toLocaleString(),
        contactId: contact.id,
      },
    };

    await this.emailService.sendEmail(emailData);
  }

  /**
   * Get all contacts with pagination and filtering.
   * @param filters Filter options.
   * @returns Paginated result of contacts.
   */
  async getAllContacts(filters: ContactFilters = {}): Promise<PaginatedResult<Contact>> {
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
      dateTo,
    } = filters;

    // Build where conditions
    const andConditions: Prisma.ContactWhereInput[] = [];

    if (status) {
      andConditions.push({ status });
    }

    if (priority) {
      andConditions.push({ priority });
    }

    if (category) {
      andConditions.push({ category });
    }

    if (search) {
      andConditions.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
          { subject: { contains: search, mode: 'insensitive' as const } },
          { message: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }

    if (dateFrom || dateTo) {
      const dateFilter: any = {};
      if (dateFrom) {
        dateFilter.gte = new Date(dateFrom);
      }
      if (dateTo) {
        dateFilter.lte = new Date(dateTo);
      }
      if (Object.keys(dateFilter).length > 0) {
        andConditions.push({ createdAt: dateFilter });
      }
    }

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: sortBy || 'createdAt',
      sortOrder: (sortOrder || 'desc') as 'asc' | 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: Prisma.ContactOrderByWithRelationInput = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy as keyof Prisma.ContactOrderByWithRelationInput] = currentSortOrder;
    } else {
      sortConditions.createdAt = 'desc';
    }

    // Execute query
    const [contacts, total] = await Promise.all([
      prisma.contact.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.contact.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: contacts,
      pagination,
    };
  }

  /**
   * Get contact by ID.
   * @param id Contact ID.
   * @returns Contact record.
   */
  async getContactById(id: string): Promise<Contact> {
    const contact = await prisma.contact.findUnique({
      where: { id },
    });

    if (!contact) {
      throw new NotFoundError(
        i18n.__('contact.not_found', { id }),
        'contact.not_found',
        { id }
      );
    }

    return contact;
  }

  /**
   * Update contact status and notes.
   * @param id Contact ID.
   * @param data Update data.
   * @param adminId Admin user ID.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated contact record.
   */
  async updateContact(
    id: string,
    data: UpdateContactInput,
    adminId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Contact> {
    const existingContact = await prisma.contact.findUnique({
      where: { id },
    });

    if (!existingContact) {
      throw new NotFoundError(
        i18n.__('contact.not_found', { id }),
        'contact.not_found',
        { id }
      );
    }

    const updatedContact = await prisma.contact.update({
      where: { id },
      data,
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'contact',
      id,
      'UPDATE',
      existingContact,
      updatedContact,
      adminId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/contacts*`);

    return updatedContact;
  }

  /**
   * Get contact statistics.
   * @returns Contact statistics.
   */
  async getStatistics(): Promise<{
    totalContacts: number;
    newContacts: number;
    readContacts: number;
    repliedContacts: number;
    closedContacts: number;
    contactsThisMonth: number;
    contactsThisWeek: number;
    contactsByCategory: Record<string, number>;
    contactsByPriority: Record<string, number>;
  }> {
    const [
      totalContacts,
      newContacts,
      readContacts,
      repliedContacts,
      closedContacts,
      contactsThisMonth,
      contactsThisWeek,
      contactsByCategory,
      contactsByPriority,
    ] = await Promise.all([
      prisma.contact.count(),
      prisma.contact.count({ where: { status: 'new' } }),
      prisma.contact.count({ where: { status: 'read' } }),
      prisma.contact.count({ where: { status: 'replied' } }),
      prisma.contact.count({ where: { status: 'closed' } }),
      prisma.contact.count({
        where: {
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
      prisma.contact.count({
        where: {
          createdAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          },
        },
      }),
      prisma.contact.groupBy({
        by: ['category'],
        _count: { category: true },
      }),
      prisma.contact.groupBy({
        by: ['priority'],
        _count: { priority: true },
      }),
    ]);

    // Transform groupBy results to objects
    const categoryStats = contactsByCategory.reduce((acc, item) => {
      acc[item.category || 'unknown'] = item._count.category;
      return acc;
    }, {} as Record<string, number>);

    const priorityStats = contactsByPriority.reduce((acc, item) => {
      acc[item.priority] = item._count.priority;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalContacts,
      newContacts,
      readContacts,
      repliedContacts,
      closedContacts,
      contactsThisMonth,
      contactsThisWeek,
      contactsByCategory: categoryStats,
      contactsByPriority: priorityStats,
    };
  }

  /**
   * Export contacts (admin only).
   * @param filters Export filters.
   * @returns Array of contacts.
   */
  async exportContacts(filters: ContactFilters = {}): Promise<Contact[]> {
    const {
      status,
      priority,
      category,
      search,
      dateFrom,
      dateTo,
    } = filters;

    // Build where conditions (same as getAllContacts)
    const andConditions: Prisma.ContactWhereInput[] = [];

    if (status) {
      andConditions.push({ status });
    }

    if (priority) {
      andConditions.push({ priority });
    }

    if (category) {
      andConditions.push({ category });
    }

    if (search) {
      andConditions.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
          { subject: { contains: search, mode: 'insensitive' as const } },
          { message: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }

    if (dateFrom || dateTo) {
      const dateFilter: any = {};
      if (dateFrom) {
        dateFilter.gte = new Date(dateFrom);
      }
      if (dateTo) {
        dateFilter.lte = new Date(dateTo);
      }
      if (Object.keys(dateFilter).length > 0) {
        andConditions.push({ createdAt: dateFilter });
      }
    }

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    return prisma.contact.findMany({
      where: whereConditions,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Mark contact as read.
   * @param id Contact ID.
   * @param adminId Admin user ID.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated contact record.
   */
  async markAsRead(
    id: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Contact> {
    return this.updateContact(
      id,
      { status: 'read' },
      adminId,
      ipAddress,
      userAgent,
    );
  }

  /**
   * Close contact.
   * @param id Contact ID.
   * @param adminId Admin user ID.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated contact record.
   */
  async closeContact(
    id: string,
    adminId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Contact> {
    return this.updateContact(
      id,
      { status: 'closed' },
      adminId,
      ipAddress,
      userAgent,
    );
  }
} 