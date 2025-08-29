import { HTTP_STATUS } from '@config/constants';
import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { successResponse } from '@core/response.util';
import type { Series } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { SeriesService } from './series.service';
import type { CreateSeriesInput, UpdateSeriesInput } from './series.validation';

export class SeriesController extends BaseController<Series> {
  private seriesService: SeriesService;

  constructor() {
    const seriesService = new SeriesService();
    super(seriesService);
    this.seriesService = seriesService;
  }

  /**
   * Creates a new series.
   * Overrides base create to use specific validation and response messages.
   */
  createSeries = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const seriesData: CreateSeriesInput = req.body;
    const series = await this.seriesService.createSeries(
      seriesData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('series.create_success'), series, HTTP_STATUS.CREATED);
  });

  /**
   * Updates a series by ID.
   * Overrides base update to use specific validation and response messages.
   */
  updateSeries = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const seriesData: UpdateSeriesInput = req.body;
    const updatedSeries = await this.seriesService.updateSeries(
      id,
      seriesData,
      req.user?.id,
      req.ip,
      req.headers['user-agent'],
    );
    successResponse(res, i18n.__('series.update_success'), updatedSeries);
  });

  /**
   * Deletes a series by ID.
   * Overrides base hardDelete to use specific response messages.
   */
  deleteSeries = this.catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    await this.seriesService.deleteSeries(id, req.user?.id, req.ip, req.headers['user-agent']);
    successResponse(res, i18n.__('series.delete_success'), null, HTTP_STATUS.NO_CONTENT);
  });
}
