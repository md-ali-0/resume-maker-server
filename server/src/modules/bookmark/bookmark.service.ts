import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import type { Bookmark, Prisma } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';

export class BookmarkService extends BaseService<Bookmark> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.bookmark);
    this.auditLogUtil = new AuditLogUtil();
  }

  async createBookmark(
    postId: string,
    userId: string,
    ipAddress = '',
    userAgent = '',
  ): Promise<Bookmark> {
    // Check post exists
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id: postId }), 'post.not_found', {
        id: postId,
      });
    }

    // Check if bookmark exists already
    const existingBookmark = await prisma.bookmark.findFirst({
      where: {
        userId,
        postId,
      },
    });
    if (existingBookmark) {
      throw new ConflictError(
        i18n.__('bookmark.already_bookmarked'),
        'bookmark.already_bookmarked',
      );
    }

    // Create bookmark
    const newBookmark = await prisma.bookmark.create({
      data: {
        user: { connect: { id: userId } },
        post: { connect: { id: postId } },
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'bookmark',
      newBookmark.id,
      'CREATE',
      null,
      newBookmark,
      userId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/users/${userId}/bookmarks*`);

    return newBookmark;
  }

  async getAllBookmarks(userId: string, filters: any = {}, search?: string): Promise<any> {
    const { page = 1, limit = 10 } = filters;
    const skip = (page - 1) * limit;

    const whereClause: Prisma.BookmarkWhereInput = {
      userId,
      post: search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { content: { contains: search, mode: 'insensitive' } },
            ],
          }
        : undefined,
    };

    const [bookmarks, totalItems] = await Promise.all([
      prisma.bookmark.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          post: {
            include: {
              author: { select: { id: true, name: true, email: true } },
              category: { select: { id: true, name: true } },
              series: { select: { id: true, name: true } },
              tags: { include: { tag: true } },
              featuredImage: { select: { id: true, url: true, filename: true } },
            },
          },
        },
      }),
      prisma.bookmark.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: bookmarks,
      pagination: {
        page,
        limit,
        total: totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async deleteBookmark(
    postId: string,
    userId: string,
    ipAddress = '',
    userAgent = '',
  ): Promise<Bookmark> {
    const existingBookmark = await prisma.bookmark.findFirst({
      where: {
        userId,
        postId,
      },
    });
    if (!existingBookmark) {
      throw new NotFoundError(i18n.__('bookmark.not_found'), 'bookmark.not_found');
    }

    // Delete bookmark (hard delete)
    const deletedBookmark = await prisma.bookmark.delete({
      where: { id: existingBookmark.id },
    });

    // Audit log (optional, if you want to keep a log of deletes)
    await this.auditLogUtil.logAudit(
      'bookmark',
      deletedBookmark.id,
      'DELETE',
      existingBookmark,
      null,
      userId,
      ipAddress,
      userAgent,
    );

    await clearCache(`/api/v1/users/${userId}/bookmarks*`);

    return deletedBookmark;
  }
}
