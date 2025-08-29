import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { BadRequestError } from '@core/error.classes';
import { paginatedResponse, successResponse } from '@core/response.util';
import type { Comment } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { CommentService } from './comment.service';
import type { CreateCommentInput, UpdateCommentInput } from './comment.validation';

export class CommentController extends BaseController<Comment> {
  private commentService: CommentService;

  constructor() {
    const commentService = new CommentService();
    super(commentService);
    this.commentService = commentService;
  }

  /**
   * Creates a new comment.
   * Overrides base create to set authorId from authenticated user.
   */
  createComment = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      throw new BadRequestError(i18n.__('errors.auth_user_missing'), 'errors.auth_user_missing');
    }
    const commentData: CreateCommentInput = req.body;
    const comment = await this.commentService.createComment(
      commentData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('comment.create_success'), comment, HTTP_STATUS.CREATED);
  });

  /**
   * Retrieves all comments with pagination, search, and filtering options.
   * Allows filtering by postId, authorId, and parentCommentId.
   */
  getAllComments = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { page, limit, search, postId, authorId, parentId } = req.query;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      postId: postId as string,
      authorId: authorId as string,
      parentCommentId: parentId as string,
      includeDeleted: false, // Do not include deleted comments by default for public access
    };

    const result = await this.commentService.getAllComments(filters, search as string);
    paginatedResponse(res, i18n.__('comment.fetch_all_success'), result);
  });

  /**
   * Updates a comment by ID.
   * Overrides base update to ensure only author or authorized user can update.
   */
  updateComment = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const commentData: UpdateCommentInput = req.body;

    if (!req.user) {
      throw new BadRequestError(i18n.__('errors.auth_user_missing'), 'errors.auth_user_missing');
    }

    const updatedComment = await this.commentService.updateComment(
      id,
      commentData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('comment.update_success'), updatedComment);
  });

  /**
   * Soft deletes a comment by ID.
   * Overrides base softDelete to ensure only author or authorized user can delete.
   */
  softDeleteComment = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;

    if (!req.user) {
      throw new BadRequestError(i18n.__('errors.auth_user_missing'), 'errors.auth_user_missing');
    }

    await this.commentService.softDeleteComment(id, req.user.id, req.ip, req.headers['user-agent']);
    successResponse(res, i18n.__('comment.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
