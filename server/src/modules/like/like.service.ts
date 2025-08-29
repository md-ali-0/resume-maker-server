import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import type { Like } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';

export class LikeService extends BaseService<Like> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.like);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Creates a new like for a post by a user.
   * @param postId The ID of the post to like.
   * @param userId The ID of the user liking the post.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created like object.
   * @throws {NotFoundError} If the post or user does not exist.
   * @throws {ConflictError} If the user has already liked the post.
   */
  async createLike(
    postId: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Like> {
    // Verify post exists
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id: postId }), 'post.not_found', {
        id: postId,
      });
    }

    // Check if already liked
    const existingLike = await prisma.like.findUnique({
      where: { userId_postId: { userId, postId } },
    });
    if (existingLike) {
      throw new ConflictError(i18n.__('like.already_liked'), 'like.already_liked');
    }

    const newLike = await prisma.like.create({
      data: {
        user: { connect: { id: userId } },
        post: { connect: { id: postId } },
      },
    });

    await this.auditLogUtil.logAudit(
      'like',
      newLike.id,
      'CREATE',
      null,
      newLike,
      userId,
      ipAddress,
      userAgent,
    );
    await clearCache(`/api/v1/posts/${postId}*`); // Clear cache for the post (as like count might change)
    return newLike;
  }

  /**
   * Deletes a like from a post by a user.
   * @param postId The ID of the post to unlike.
   * @param userId The ID of the user unliking the post.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The deleted like object.
   * @throws {NotFoundError} If the like does not exist.
   */
  async deleteLike(
    postId: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Like> {
    const existingLike = await prisma.like.findUnique({
      where: { userId_postId: { userId, postId } },
    });
    if (!existingLike) {
      throw new NotFoundError(i18n.__('like.not_found'), 'like.not_found');
    }

    const deletedLike = await prisma.like.delete({ where: { id: existingLike.id } });
    await clearCache(`/api/v1/posts/${postId}*`); // Clear cache for the post
    return deletedLike;
  }

  async findById(id: string): Promise<Like> {
    const like = await this.model.findUnique({ where: { id } });
    if (!like) {
      throw new NotFoundError(i18n.__('like.not_found', { id }), 'like.not_found', { id });
    }
    return like;
  }
}
