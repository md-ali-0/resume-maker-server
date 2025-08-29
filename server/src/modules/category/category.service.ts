import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import type { Category, Prisma } from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { generateSlug } from '@utils/slug.util';
import { CATEGORY_SEARCHABLE_FIELDS, ENUM_YN } from './category.constants';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.validation';

const prisma = new PrismaClient();

export class CategoryService extends BaseService<Category> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.category);
    this.auditLogUtil = new AuditLogUtil();
  }

  async create(
    data: CreateCategoryInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Category> {
    const existingCategoryByName = await this.model.findUnique({
      where: { name: data.name },
    });
    if (existingCategoryByName) {
      throw new ConflictError(
        i18n.__('category.name_already_exists'),
        'category.name_already_exists',
      );
    }

    const baseSlug = generateSlug(data.name);
    let slug = baseSlug;
    let counter = 0;
    while (await this.findBySlug(slug)) {
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    const newCategory = await this.model.create({
      data: {
        name: data.name,
        slug: slug,
      },
    });

    await this.auditLogUtil.logAudit(
      'category',
      newCategory.id,
      'CREATE',
      null,
      newCategory,
      changedBy,
      ipAddress,
      userAgent,
    );
    await clearCache('/api/v1/categories*');
    return newCategory;
  }

  async getAll(filters: any = {}): Promise<any> {
    const { searchTerm, needProperty, select, delete: isDelete, ...filtersData } = filters;

    // Set default values - Categories don't have status field
    const shouldIncludeDeleted = isDelete === ENUM_YN.YES;

    // Build search conditions
    const andConditions: Prisma.CategoryWhereInput[] = [];

    if (searchTerm) {
      const searchConditions = CATEGORY_SEARCHABLE_FIELDS.map((field: string) => ({
        [field]: { contains: searchTerm, mode: 'insensitive' as const },
      }));
      andConditions.push({ OR: searchConditions });
    }

    // Build filter conditions
    if (Object.keys(filtersData).length) {
      const filterConditions: Prisma.CategoryWhereInput[] = [];
      Object.entries(filtersData).forEach(([field, value]) => {
        if (typeof value === 'string') {
          filterConditions.push({ [field]: value });
        }
      });
      if (filterConditions.length > 0) {
        andConditions.push({ AND: filterConditions });
      }
    }

    // Categories don't have soft delete, so we don't need this filter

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
    const sortConditions: Prisma.CategoryOrderByWithRelationInput = {};
    if (sortBy && sortOrder) {
      sortConditions[sortBy as keyof Prisma.CategoryOrderByWithRelationInput] = sortOrder;
    } else {
      sortConditions.name = 'asc';
    }

    // Execute query
    const [data, total] = await Promise.all([
      this.model.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: limit,
      }),
      this.model.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, page, limit);

    return {
      data,
      pagination,
    };
  }

  async update(
    id: string,
    data: UpdateCategoryInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Category> {
    const existingCategory = await this.model.findUnique({
      where: { id },
    });
    if (!existingCategory) {
      throw new NotFoundError(i18n.__('category.not_found', { id }), 'category.not_found', { id });
    }

    const updateData: Prisma.CategoryUpdateInput = { ...data };

    if (data.name && data.name !== existingCategory.name) {
      const existingCategoryByName = await this.model.findUnique({
        where: { name: data.name },
      });
      if (existingCategoryByName && existingCategoryByName.id !== id) {
        throw new ConflictError(
          i18n.__('category.name_already_exists'),
          'category.name_already_exists',
        );
      }
      const baseSlug = generateSlug(data.name);
      let slug = baseSlug;
      let counter = 0;
      while (await this.findBySlug(slug)) {
        if (slug === existingCategory.slug) break;
        counter++;
        slug = `${baseSlug}-${counter}`;
      }
      updateData.slug = slug;
    }

    const updatedCategory = await this.model.update({
      where: { id },
      data: updateData,
    });

    await this.auditLogUtil.logAudit(
      'category',
      updatedCategory.id,
      'UPDATE',
      existingCategory,
      updatedCategory,
      changedBy,
      ipAddress,
      userAgent,
    );

    await clearCache(`/api/v1/categories/${id}`);
    await clearCache('/api/v1/categories*');
    return updatedCategory;
  }

  async deleteCategory(
    id: string,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<void> {
    await this.hardDelete(id, changedBy, ipAddress, userAgent);
    await clearCache(`/api/v1/categories/${id}`);
    await clearCache('/api/v1/categories*');
  }

  async findById(id: string): Promise<Category> {
    const category = await this.model.findUnique({ where: { id } });
    if (!category) {
      throw new NotFoundError(i18n.__('category.not_found', { id }), 'category.not_found', { id });
    }
    return category;
  }

  private async findBySlug(slug: string): Promise<Category | null> {
    return await this.model.findUnique({ where: { slug } });
  }
}
