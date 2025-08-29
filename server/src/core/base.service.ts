import { PrismaClient } from '@prisma/client';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';

interface BaseFilters {
  page?: number;
  limit?: number;
  searchTerm?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  delete?: string;
}

interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export class BaseService<T> {
  protected prisma = new PrismaClient();
  protected model: any;

  constructor(model: any) {
    this.model = model;
  }

  async findById(id: string) {
    return this.model.findUnique({ where: { id } });
  }

  async findAll() {
    return this.model.findMany();
  }

  async create(data: any, changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.create({ data });
  }

  async getAll(filters: BaseFilters = {}): Promise<PaginatedResult<T>> {
    const { page, limit, searchTerm, sortBy, sortOrder, delete: isDelete } = filters;

    // Set default values
    const shouldIncludeDeleted = isDelete === 'YES';

    // Build where conditions
    const whereConditions: any = {};
    if (!shouldIncludeDeleted) {
      whereConditions.deletedAt = null;
    }

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy,
      sortOrder: sortOrder || 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: any = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy] = currentSortOrder;
    } else {
      sortConditions.createdAt = 'desc';
    }

    // Execute query
    const [data, total] = await Promise.all([
      this.model.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      this.model.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data,
      pagination,
    };
  }

  async update(id: string, data: any, changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.update({
      where: { id },
      data,
    });
  }

  async softDelete(id: string, changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async restore(id: string, changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  async hardDelete(id: string, changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.delete({
      where: { id },
    });
  }

  async bulkSoftDelete(ids: string[], changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  }

  async bulkHardDelete(ids: string[], changedBy?: string, ipAddress?: string, userAgent?: string) {
    return this.model.deleteMany({
      where: { id: { in: ids } },
    });
  }

  async exportData(format: string) {
    const data = await this.model.findMany();
    // Basic implementation - in a real app, you'd want proper CSV/Excel generation
    return Buffer.from(JSON.stringify(data, null, 2));
  }
}
