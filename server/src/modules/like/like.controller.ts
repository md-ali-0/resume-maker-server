import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { BadRequestError } from '@core/error.classes';
import { successResponse } from '@core/response.util';
import type { Like } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { LikeService } from './like.service';
import type { CreateLikeInput } from './like.validation';

export class LikeController extends BaseController<Like> {
  private likeService: LikeService;

  constructor() {
    const likeService = new LikeService();
    super(likeService);
    this.likeService = likeService;
  }

  /**
   * Creates a new like for a post.
   * Overrides base create to set userId from authenticated user.
   */
  createLike = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user?.id) {
      throw new BadRequestError(i18n.__('errors.auth_user_missing'), 'errors.auth_user_missing');
    }
    const likeData: CreateLikeInput = req.body;
    const like = await this.likeService.createLike(
      likeData.postId,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('like.create_success'), like, HTTP_STATUS.CREATED);
  });

  /**
   * Deletes a like from a post.
   * Expects postId in `req.query`.
   */
  deleteLike = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { postId } = req.query as { postId: string };

    if (!req.user?.id) {
      throw new BadRequestError(i18n.__('errors.auth_user_missing'), 'errors.auth_user_missing');
    }

    await this.likeService.deleteLike(postId, req.user.id, req.ip, req.headers['user-agent']);
    successResponse(res, i18n.__('like.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
