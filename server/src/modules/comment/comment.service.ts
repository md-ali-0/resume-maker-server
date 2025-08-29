import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ForbiddenError, NotFoundError } from '@core/error.classes';
import { addCommentNotificationJob } from '@jobs/queue';
import { clearCache } from '@middlewares/cache.middleware';
import type { Comment, Prisma } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';

// Remove: import { CommentRepository } from "./comment.repository"
import type { CreateCommentInput, UpdateCommentInput } from './comment.validation';

export class CommentService extends BaseService<Comment> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.comment);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Creates a new comment.
   * @param data Comment creation data.
   * @param authorId The ID of the author.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created comment object.
   * @throws {NotFoundError} If the post or parent comment does not exist.
   */
  async createComment(
    data: CreateCommentInput,
    authorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Comment> {
    // Verify post exists and get post details with author
    const post = await prisma.post.findUnique({
      where: { id: data.postId },
      include: {
        author: { select: { id: true, name: true, email: true } },
      },
    });
    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id: data.postId }), 'post.not_found', {
        id: data.postId,
      });
    }

    // Verify parent comment exists if provided
    if (data.parentCommentId) {
      const parentComment = await prisma.comment.findUnique({
        where: { id: data.parentCommentId },
      });
      if (!parentComment) {
        throw new NotFoundError(
          i18n.__('comment.parent_not_found', { id: data.parentCommentId }),
          'comment.parent_not_found',
          { id: data.parentCommentId },
        );
      }
    }

    // Get commenter details
    const commenter = await prisma.user.findUnique({
      where: { id: authorId },
      select: { id: true, name: true, email: true },
    });

    const newComment = await prisma.comment.create({
      data: {
        content: data.content,
        author: { connect: { id: authorId } },
        post: { connect: { id: data.postId } },
        parentComment: data.parentCommentId ? { connect: { id: data.parentCommentId } } : undefined,
      },
    });

    // Send email notification to post author (if commenter is not the post author)
    try {
      if (post.author?.email && post.author.id !== authorId) {
        await addCommentNotificationJob(post.author.email, post.author.name || 'Author', {
          commenterName: commenter?.name || 'Anonymous',
          postTitle: post.title,
          postSlug: post.slug,
          commentText: data.content,
        });
      }
    } catch (error) {
      console.error('Failed to queue comment notification email:', error);
    }

    await this.auditLogUtil.logAudit(
      'comment',
      newComment.id,
      'CREATE',
      null,
      newComment,
      authorId,
      ipAddress,
      userAgent,
    );
    await clearCache(`/api/v1/posts/${data.postId}/comments*`); // Clear cache for comments on this post
    return newComment;
  }

  /**
   * Retrieves all comments with pagination, search, and filtering options.
   * @param options Pagination, search, and filter options.
   * @param includeDeleted Optional: Whether to include soft-deleted comments.
   * @returns A paginated result of comments.
   */
  async getAllComments(filters: any = {}, search?: string): Promise<any> {
    const {
      page = 1,
      limit = 10,
      postId,
      authorId,
      parentCommentId,
      includeDeleted = false,
    } = filters;
    const skip = (page - 1) * limit;

    const whereClause: Prisma.CommentWhereInput = {
      AND: [
        search
          ? {
              content: { contains: search, mode: 'insensitive' },
            }
          : {},
        postId ? { postId } : {},
        authorId ? { authorId } : {},
        parentCommentId ? { parentCommentId } : { parentCommentId: null }, // Only top-level comments by default
        !includeDeleted ? { deletedAt: null } : {},
      ],
    };

    const [comments, totalItems] = await Promise.all([
      prisma.comment.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          author: { select: { id: true, name: true, email: true } },
          post: { select: { id: true, title: true, slug: true } },
          parentComment: { select: { id: true, content: true } },
        },
      }),
      prisma.comment.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: comments,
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

  /**
   * Updates a comment by ID.
   * Ensures the user has permission to update the comment (either author or moderator).
   * @param id The ID of the comment to update.
   * @param data Comment update data.
   * @param userId The ID of the user performing the update.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated comment object.
   * @throws {NotFoundError} If the comment is not found.
   * @throws {ForbiddenError} If the user is not authorized to update the comment.
   */
  async updateComment(
    id: string,
    data: UpdateCommentInput,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Comment> {
    const existingComment = await prisma.comment.findUnique({ where: { id } });
    if (!existingComment) {
      throw new NotFoundError(i18n.__('comment.not_found', { id }), 'comment.not_found', { id });
    }

    // Check if the user is the author or has 'comment:moderate' permission
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userPermissions: { select: { permission: { select: { name: true } } } } },
    });
    const hasModeratePermission = user?.userPermissions.some(
      (p: { permission: { name: string } }) => p.permission.name === 'comment:moderate',
    );

    if (existingComment.authorId !== userId && !hasModeratePermission) {
      throw new ForbiddenError(
        i18n.__('comment.not_authorized_to_update'),
        'comment.not_authorized_to_update',
      );
    }

    const updatedComment = await prisma.comment.update({
      where: { id },
      data,
    });
    await clearCache(`/api/v1/posts/${updatedComment.postId}/comments*`); // Clear cache for comments on this post
    await clearCache(`/api/v1/comments/${id}`); // Clear cache for specific comment
    return updatedComment;
  }

  /**
   * Soft deletes a comment by ID.
   * Ensures the user has permission to delete the comment (either author or moderator).
   * @param id The ID of the comment to soft delete.
   * @param userId The ID of the user performing the delete.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The soft-deleted comment object.
   * @throws {NotFoundError} If the comment is not found.
   * @throws {ForbiddenError} If the user is not authorized to delete the comment.
   */
  async softDeleteComment(
    id: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Comment> {
    const existingComment = await prisma.comment.findUnique({ where: { id } });
    if (!existingComment) {
      throw new NotFoundError(i18n.__('comment.not_found', { id }), 'comment.not_found', { id });
    }

    // Check if the user is the author or has 'comment:moderate' permission
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { userPermissions: { select: { permission: { select: { name: true } } } } },
    });
    const hasModeratePermission = user?.userPermissions.some(
      (p: { permission: { name: string } }) => p.permission.name === 'comment:moderate',
    );

    if (existingComment.authorId !== userId && !hasModeratePermission) {
      throw new ForbiddenError(
        i18n.__('comment.not_authorized_to_delete'),
        'comment.not_authorized_to_delete',
      );
    }

    // Soft delete: set a deletedAt timestamp (assuming soft delete is implemented this way)
    const deletedComment = await prisma.comment.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await clearCache(`/api/v1/posts/${deletedComment.postId}/comments*`); // Clear cache for comments on this post
    await clearCache(`/api/v1/comments/${id}`); // Clear cache for specific comment
    return deletedComment;
  }

  async findById(id: string): Promise<Comment> {
    const comment = await this.model.findUnique({ where: { id } });
    if (!comment) {
      throw new NotFoundError(i18n.__('comment.not_found', { id }), 'comment.not_found', { id });
    }
    return comment;
  }
}
