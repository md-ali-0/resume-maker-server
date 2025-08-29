import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { errorResponse, paginatedResponse, successResponse } from '@core/response.util';
import type { Bookmark } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { BookmarkService } from './bookmark.service';
import { CreateBookmarkInput } from './bookmark.validation';

export class BookmarkController extends BaseController<Bookmark> {
  private bookmarkService: BookmarkService;

  constructor() {
    const bookmarkService = new BookmarkService();
    super(bookmarkService);
    this.bookmarkService = bookmarkService;
  }

  /**
   * Retrieves all bookmarked posts for the current user.
   */
  getAllBookmarks = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      return errorResponse(res, i18n.__('errors.auth_user_missing'), 401, {
        path: req.path,
        message: i18n.__('errors.auth_user_missing'),
      });
    }

    const { page, limit, search } = req.query;
    const paginationOptions = {
      page: page ? Number.parseInt(page as string, 10) : undefined,
      limit: limit ? Number.parseInt(limit as string, 10) : undefined,
    };

    const result = await this.bookmarkService.getAllBookmarks(
      req.user.id,
      paginationOptions,
      search as string,
    );
    paginatedResponse(res, i18n.__('bookmark.fetch_all_success'), result);
  });

  /**
   * Creates a new bookmark for a post.
   * Overrides base create to set userId from authenticated user.
   */
  createBookmark = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      return errorResponse(res, i18n.__('errors.auth_user_missing'), 401, {
        path: req.path,
        message: i18n.__('errors.auth_user_missing'),
      });
    }

    const bookmarkData: z.infer<typeof CreateBookmarkInput> = req.body;

    // Validate postId presence and type
    if (!bookmarkData.postId || typeof bookmarkData.postId !== 'string') {
      return errorResponse(res, i18n.__('bookmark.invalid_post_id'), 400, {
        path: req.path,
        message: i18n.__('bookmark.invalid_post_id'),
      });
    }

    const userAgent = req.headers['user-agent'];
    const ipAddress = typeof req.ip === 'string' ? req.ip : '';

    const bookmark = await this.bookmarkService.createBookmark(
      bookmarkData.postId,
      req.user.id,
      ipAddress,
      userAgent ?? '',
    );

    successResponse(res, i18n.__('bookmark.create_success'), bookmark, HTTP_STATUS.CREATED);
  });

  /**
   * Deletes a bookmark from a post.
   * Expects postId in `req.query`.
   */
  deleteBookmark = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const postId = typeof req.query.postId === 'string' ? req.query.postId : null;

    if (!postId) {
      return errorResponse(res, i18n.__('bookmark.invalid_post_id'), 400, {
        path: req.path,
        message: i18n.__('bookmark.invalid_post_id'),
      });
    }

    if (!req.user?.id) {
      return errorResponse(res, i18n.__('errors.auth_user_missing'), 401, {
        path: req.path,
        message: i18n.__('errors.auth_user_missing'),
      });
    }

    const userAgent = req.headers['user-agent'];
    const ipAddress = typeof req.ip === 'string' ? req.ip : '';

    await this.bookmarkService.deleteBookmark(postId, req.user.id, ipAddress, userAgent ?? '');
    successResponse(res, i18n.__('bookmark.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
