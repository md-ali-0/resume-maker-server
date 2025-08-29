import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import { Newsletter, Prisma } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { SubscribeNewsletterInput, UnsubscribeNewsletterInput, UpdateNewsletterInput } from './newsletter.validation';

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

interface NewsletterFilters {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  isActive?: boolean;
  search?: string;
}

export class NewsletterService extends BaseService<Newsletter> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.newsletter);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Subscribe to newsletter.
   * @param data Newsletter subscription data.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created newsletter subscription.
   */
  async subscribe(
    data: SubscribeNewsletterInput,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Newsletter> {
    // Check if email already exists
    const existingSubscription = await prisma.newsletter.findUnique({
      where: { email: data.email },
    });

    if (existingSubscription) {
      if (existingSubscription.isActive) {
        throw new ConflictError(
          i18n.__('newsletter.already_subscribed', { email: data.email }),
          'newsletter.already_subscribed',
          { email: data.email }
        );
      } else {
        // Reactivate existing subscription
        const reactivatedSubscription = await prisma.newsletter.update({
          where: { email: data.email },
          data: {
            isActive: true,
            unsubscribedAt: null,
            firstName: data.firstName,
            lastName: data.lastName,
            source: data.source,
            preferences: data.preferences,
            ipAddress,
            userAgent,
            updatedAt: new Date(),
          },
        });

        // Audit log
        await this.auditLogUtil.logAudit(
          'newsletter',
          reactivatedSubscription.id,
          'REACTIVATE',
          existingSubscription,
          reactivatedSubscription,
          null,
          ipAddress,
          userAgent,
        );

        // Clear cache
        await clearCache(`/api/v1/newsletter*`);

        return reactivatedSubscription;
      }
    }

    // Create new subscription
    const subscription = await prisma.newsletter.create({
      data: {
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        source: data.source,
        preferences: data.preferences,
        ipAddress,
        userAgent,
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'newsletter',
      subscription.id,
      'CREATE',
      null,
      subscription,
      null,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/newsletter*`);

    return subscription;
  }

  /**
   * Unsubscribe from newsletter.
   * @param data Unsubscription data.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated newsletter subscription.
   */
  async unsubscribe(
    data: UnsubscribeNewsletterInput,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Newsletter> {
    const subscription = await prisma.newsletter.findUnique({
      where: { email: data.email },
    });

    if (!subscription) {
      throw new NotFoundError(
        i18n.__('newsletter.not_found', { email: data.email }),
        'newsletter.not_found',
        { email: data.email }
      );
    }

    if (!subscription.isActive) {
      throw new ConflictError(
        i18n.__('newsletter.already_unsubscribed', { email: data.email }),
        'newsletter.already_unsubscribed',
        { email: data.email }
      );
    }

    const updatedSubscription = await prisma.newsletter.update({
      where: { email: data.email },
      data: {
        isActive: false,
        unsubscribedAt: new Date(),
                  preferences: {
            ...(subscription.preferences as any),
            unsubscriptionReason: data.reason,
          },
        ipAddress,
        userAgent,
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'newsletter',
      subscription.id,
      'UNSUBSCRIBE',
      subscription,
      updatedSubscription,
      null,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/newsletter*`);

    return updatedSubscription;
  }

  /**
   * Update newsletter subscription preferences.
   * @param email Email of the subscriber.
   * @param data Update data.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated newsletter subscription.
   */
  async updatePreferences(
    email: string,
    data: UpdateNewsletterInput,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Newsletter> {
    const subscription = await prisma.newsletter.findUnique({
      where: { email },
    });

    if (!subscription) {
      throw new NotFoundError(
        i18n.__('newsletter.not_found', { email }),
        'newsletter.not_found',
        { email }
      );
    }

    const updatedSubscription = await prisma.newsletter.update({
      where: { email },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        preferences: {
          ...(subscription.preferences as any),
          ...data.preferences,
        },
        ipAddress,
        userAgent,
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'newsletter',
      subscription.id,
      'UPDATE',
      subscription,
      updatedSubscription,
      null,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/newsletter*`);

    return updatedSubscription;
  }

  /**
   * Get all newsletter subscriptions with pagination and filtering.
   * @param filters Filter options.
   * @returns Paginated result of newsletter subscriptions.
   */
  async getAllSubscriptions(filters: NewsletterFilters = {}): Promise<PaginatedResult<Newsletter>> {
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      isActive,
      search,
    } = filters;

    // Build where conditions
    const andConditions: Prisma.NewsletterWhereInput[] = [];

    if (isActive !== undefined) {
      andConditions.push({ isActive });
    }

    if (search) {
      andConditions.push({
        OR: [
          { email: { contains: search, mode: 'insensitive' as const } },
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: sortBy || 'subscribedAt',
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
    const sortConditions: Prisma.NewsletterOrderByWithRelationInput = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy as keyof Prisma.NewsletterOrderByWithRelationInput] = currentSortOrder;
    } else {
      sortConditions.subscribedAt = 'desc';
    }

    // Execute query
    const [subscriptions, total] = await Promise.all([
      prisma.newsletter.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.newsletter.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: subscriptions,
      pagination,
    };
  }

  /**
   * Get subscription by email.
   * @param email Email address.
   * @returns Newsletter subscription.
   */
  async getByEmail(email: string): Promise<Newsletter> {
    const subscription = await prisma.newsletter.findUnique({
      where: { email },
    });

    if (!subscription) {
      throw new NotFoundError(
        i18n.__('newsletter.not_found', { email }),
        'newsletter.not_found',
        { email }
      );
    }

    return subscription;
  }

  /**
   * Get subscription by ID.
   * @param id Newsletter subscription ID.
   * @returns Newsletter subscription.
   */
  async getById(id: string): Promise<Newsletter> {
    const subscription = await prisma.newsletter.findUnique({
      where: { id },
    });

    if (!subscription) {
      throw new NotFoundError(
        i18n.__('newsletter.not_found', { id }),
        'newsletter.not_found',
        { id }
      );
    }

    return subscription;
  }

  /**
   * Get newsletter statistics.
   * @returns Newsletter statistics.
   */
  async getStatistics(): Promise<{
    totalSubscribers: number;
    activeSubscribers: number;
    inactiveSubscribers: number;
    subscriptionsThisMonth: number;
    subscriptionsThisWeek: number;
  }> {
    const [
      totalSubscribers,
      activeSubscribers,
      inactiveSubscribers,
      subscriptionsThisMonth,
      subscriptionsThisWeek,
    ] = await Promise.all([
      prisma.newsletter.count(),
      prisma.newsletter.count({ where: { isActive: true } }),
      prisma.newsletter.count({ where: { isActive: false } }),
      prisma.newsletter.count({
        where: {
          subscribedAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
      prisma.newsletter.count({
        where: {
          subscribedAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          },
        },
      }),
    ]);

    return {
      totalSubscribers,
      activeSubscribers,
      inactiveSubscribers,
      subscriptionsThisMonth,
      subscriptionsThisWeek,
    };
  }

  /**
   * Soft delete a newsletter subscription (admin only).
   * @param id Newsletter subscription ID.
   * @param userId User performing the deletion.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The deleted newsletter subscription.
   */
  async softDelete(
    id: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Newsletter> {
    const subscription = await prisma.newsletter.findUnique({
      where: { id },
    });

    if (!subscription) {
      throw new NotFoundError(
        i18n.__('newsletter.not_found_by_id', { id }),
        'newsletter.not_found_by_id',
        { id }
      );
    }

    const deletedSubscription = await prisma.newsletter.update({
      where: { id },
      data: {
        isActive: false,
        unsubscribedAt: new Date(),
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'newsletter',
      id,
      'DELETE',
      subscription,
      deletedSubscription,
      userId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/newsletter*`);

    return deletedSubscription;
  }

  /**
   * Export newsletter subscribers (admin only).
   * @param isActive Filter by active status.
   * @returns Array of newsletter subscriptions.
   */
  async exportSubscribers(isActive?: boolean): Promise<Newsletter[]> {
    const whereConditions: Prisma.NewsletterWhereInput = {};
    
    if (isActive !== undefined) {
      whereConditions.isActive = isActive;
    }

    return prisma.newsletter.findMany({
      where: whereConditions,
      orderBy: { subscribedAt: 'desc' },
    });
  }
} 