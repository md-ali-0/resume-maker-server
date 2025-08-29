import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import type { Prisma, Series } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { generateSlug } from '@utils/slug.util';
import { ENUM_YN, SERIES_SEARCHABLE_FIELDS } from './series.constants';
import type { CreateSeriesInput, UpdateSeriesInput } from './series.validation';

export class SeriesService extends BaseService<Series> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.series);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Creates a new series.
   * Generates a unique slug for the series.
   * @param data The series data.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created series.
   * @throws {ConflictError} If a series with the same name or slug already exists.
   */
  async createSeries(
    data: CreateSeriesInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Series> {
    const existingSeriesByName = await prisma.series.findUnique({ where: { name: data.name } });
    if (existingSeriesByName) {
      throw new ConflictError(i18n.__('series.name_already_exists'), 'series.name_already_exists');
    }

    const baseSlug = generateSlug(data.name);
    let slug = baseSlug;
    let counter = 0;
    while (await prisma.series.findUnique({ where: { slug } })) {
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    const newSeries = await prisma.series.create({
      data: {
        name: data.name,
        slug: slug,
        description: data.description,
      },
    });

    await this.auditLogUtil.logAudit(
      'series',
      newSeries.id,
      'CREATE',
      null,
      newSeries,
      changedBy,
      ipAddress,
      userAgent,
    );
    await clearCache('/api/v1/series*'); // Clear cache for all series
    return newSeries;
  }

  /**
   * Retrieves all series with pagination and optional search.
   * @param filters Filter options including search, pagination, and field selection.
   * @returns A paginated result of series.
   */
  async getAll(filters: any = {}): Promise<any> {
    const { searchTerm, needProperty, select, delete: isDelete, ...filtersData } = filters;

    // Set default values - Series don't have status field
    const shouldIncludeDeleted = isDelete === ENUM_YN.YES;

    // Build search conditions
    const andConditions: Prisma.SeriesWhereInput[] = [];

    if (searchTerm) {
      const searchConditions = SERIES_SEARCHABLE_FIELDS.map((field: string) => ({
        [field]: { contains: searchTerm, mode: 'insensitive' as const },
      }));
      andConditions.push({ OR: searchConditions });
    }

    // Build filter conditions
    if (Object.keys(filtersData).length) {
      const filterConditions: Prisma.SeriesWhereInput[] = [];
      Object.entries(filtersData).forEach(([field, value]) => {
        if (typeof value === 'string') {
          filterConditions.push({ [field]: value });
        }
      });
      if (filterConditions.length > 0) {
        andConditions.push({ AND: filterConditions });
      }
    }

    // Series don't have soft delete, so we don't need this filter

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate pagination
    const paginationOptions = {
      page: filters.page || 1,
      limit: filters.limit || 10,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder || 'desc',
    };

    const { page, limit, skip, sortBy, sortOrder } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: Prisma.SeriesOrderByWithRelationInput = {};
    if (sortBy && sortOrder) {
      sortConditions[sortBy as keyof Prisma.SeriesOrderByWithRelationInput] = sortOrder;
    } else {
      sortConditions.name = 'asc';
    }

    // Execute query
    const [data, total] = await Promise.all([
      prisma.series.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: limit,
      }),
      prisma.series.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, page, limit);

    return {
      data,
      pagination,
    };
  }

  /**
   * Updates a series by ID.
   * Regenerates slug if name changes.
   * @param id The ID of the series to update.
   * @param data The data to update.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated series.
   * @throws {NotFoundError} If the series is not found.
   * @throws {ConflictError} If the updated name or slug conflicts with an existing series.
   */
  async updateSeries(
    id: string,
    data: UpdateSeriesInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Series> {
    const existingSeries = await prisma.series.findUnique({ where: { id } });
    if (!existingSeries) {
      throw new NotFoundError(i18n.__('series.not_found', { id }), 'series.not_found', { id });
    }

    const updateData: any = { ...data };
    if (data.name && data.name !== existingSeries.name) {
      const existingSeriesByName = await prisma.series.findUnique({ where: { name: data.name } });
      if (existingSeriesByName && existingSeriesByName.id !== id) {
        throw new ConflictError(
          i18n.__('series.name_already_exists'),
          'series.name_already_exists',
        );
      }
      // Regenerate slug if name changes
      const baseSlug = generateSlug(data.name);
      let slug = baseSlug;
      let counter = 0;
      let found = await prisma.series.findUnique({ where: { slug } });
      while (found && found.id !== id) {
        counter++;
        slug = `${baseSlug}-${counter}`;
        found = await prisma.series.findUnique({ where: { slug } });
      }
      updateData.slug = slug;
    }

    const updatedSeries = await prisma.series.update({
      where: { id },
      data: updateData,
    });
    await clearCache(`/api/v1/series/${id}`); // Clear cache for specific series
    await clearCache('/api/v1/series*'); // Clear cache for all series
    return updatedSeries;
  }

  /**
   * Deletes a series by ID.
   * @param id The ID of the series to delete.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The deleted series.
   * @throws {NotFoundError} If the series is not found.
   */
  async deleteSeries(
    id: string,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Series> {
    const existingSeries = await prisma.series.findUnique({ where: { id } });
    if (!existingSeries) {
      throw new NotFoundError(i18n.__('series.not_found', { id }), 'series.not_found', { id });
    }
    const deletedSeries = await prisma.series.delete({ where: { id } });
    await clearCache(`/api/v1/series/${id}`); // Clear cache for specific series
    await clearCache('/api/v1/series*'); // Clear cache for all series
    return deletedSeries;
  }

  async findById(id: string): Promise<Series> {
    const series = await this.model.findUnique({ where: { id } });
    if (!series) {
      throw new NotFoundError(i18n.__('series.not_found', { id }), 'series.not_found', { id });
    }
    return series;
  }
}
