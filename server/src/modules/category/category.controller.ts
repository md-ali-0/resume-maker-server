import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { successResponse } from '@core/response.util';
import type { Category } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { CategoryService } from './category.service';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.validation';

export class CategoryController extends BaseController<Category> {
  private categoryService: CategoryService;

  constructor() {
    const categoryService = new CategoryService();
    super(categoryService);
    this.categoryService = categoryService;
  }

  /**
   * Creates a new category.
   * Overrides base create to use specific validation and response messages.
   */
  createCategory = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const categoryData: CreateCategoryInput = req.body;
    const category = await this.categoryService.create(
      categoryData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('category.create_success'), category, HTTP_STATUS.CREATED);
  });

  /**
   * Updates a category by ID.
   * Overrides base update to use specific validation and response messages.
   */
  updateCategory = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const categoryData: UpdateCategoryInput = req.body;
    const updatedCategory = await this.categoryService.update(
      id,
      categoryData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('category.update_success'), updatedCategory);
  });

  /**
   * Deletes a category by ID.
   * Overrides base hardDelete to use specific response messages.
   */
  deleteCategory = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    await this.categoryService.deleteCategory(id, req.user?.id, req.ip, req.headers['user-agent']);
    successResponse(res, i18n.__('category.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
