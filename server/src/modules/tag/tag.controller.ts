import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { successResponse } from '@core/response.util';
import type { Tag } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { TagService } from './tag.service';
import type { CreateTagInput, UpdateTagInput } from './tag.validation';

export class TagController extends BaseController<Tag> {
  private tagService: TagService;

  constructor() {
    const tagService = new TagService();
    super(tagService);
    this.tagService = tagService;
  }

  /**
   * Creates a new tag.
   * Overrides base create to use specific validation and response messages.
   */
  createTag = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const tagData: CreateTagInput = req.body;
    const tag = await this.tagService.createTag(
      tagData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('tag.create_success'), tag, HTTP_STATUS.CREATED);
  });

  /**
   * Updates a tag by ID.
   * Overrides base update to use specific validation and response messages.
   */
  updateTag = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const tagData: UpdateTagInput = req.body;
    const updatedTag = await this.tagService.updateTag(
      id,
      tagData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('tag.update_success'), updatedTag);
  });

  /**
   * Deletes a tag by ID.
   * Overrides base hardDelete to use specific response messages.
   */
  deleteTag = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    await this.tagService.deleteTag(id, req.user?.id, req.ip, req.headers['user-agent']);
    successResponse(res, i18n.__('tag.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
