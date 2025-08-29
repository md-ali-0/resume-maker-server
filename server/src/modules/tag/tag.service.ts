import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ConflictError, NotFoundError } from '@core/error.classes';
import { clearCache } from '@middlewares/cache.middleware';
import type { Prisma, Tag } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { generateSlug } from '@utils/slug.util';
import { ENUM_YN, TAG_SEARCHABLE_FIELDS } from './tag.constants';
import type { CreateTagInput, UpdateTagInput } from './tag.validation';

export class TagService extends BaseService<Tag> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.tag);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Creates a new tag.
   * Generates a unique slug for the tag.
   * @param data The tag data.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created tag.
   * @throws {ConflictError} If a tag with the same name or slug already exists.
   */
  async createTag(
    data: CreateTagInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Tag> {
    const existingTagByName = await prisma.tag.findUnique({ where: { name: data.name } });
    if (existingTagByName) {
      throw new ConflictError(i18n.__('tag.name_already_exists'), 'tag.name_already_exists');
    }

    const baseSlug = generateSlug(data.name);
    let slug = baseSlug;
    let counter = 0;
    while (await prisma.tag.findUnique({ where: { slug } })) {
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    const newTag = await prisma.tag.create({
      data: {
        name: data.name,
        slug: slug,
      },
    });

    await this.auditLogUtil.logAudit(
      'tag',
      newTag.id,
      'CREATE',
      null,
      newTag,
      changedBy,
      ipAddress,
      userAgent,
    );
    await clearCache('/api/v1/tags*'); // Clear cache for all tags
    return newTag;
  }

  /**
   * Retrieves all tags with pagination and optional search.
   * @param filters Filter options including search, pagination, and field selection.
   * @returns A paginated result of tags.
   */
  async getAll(filters: any = {}): Promise<any> {
    const { searchTerm, needProperty, select, delete: isDelete, ...filtersData } = filters;

    // Set default values - Tags don't have status field
    const shouldIncludeDeleted = isDelete === ENUM_YN.YES;

    // Build search conditions
    const andConditions: Prisma.TagWhereInput[] = [];

    if (searchTerm) {
      const searchConditions = TAG_SEARCHABLE_FIELDS.map((field: string) => ({
        [field]: { contains: searchTerm, mode: 'insensitive' as const },
      }));
      andConditions.push({ OR: searchConditions });
    }

    // Build filter conditions
    if (Object.keys(filtersData).length) {
      const filterConditions: Prisma.TagWhereInput[] = [];
      Object.entries(filtersData).forEach(([field, value]) => {
        if (typeof value === 'string') {
          filterConditions.push({ [field]: value });
        }
      });
      if (filterConditions.length > 0) {
        andConditions.push({ AND: filterConditions });
      }
    }

    // Tags don't have soft delete, so we don't need this filter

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
    const sortConditions: Prisma.TagOrderByWithRelationInput = {};
    if (sortBy && sortOrder) {
      sortConditions[sortBy as keyof Prisma.TagOrderByWithRelationInput] = sortOrder;
    } else {
      sortConditions.name = 'asc';
    }

    // Execute query
    const [data, total] = await Promise.all([
      prisma.tag.findMany({
        where: whereConditions,
        orderBy: sortConditions,
        skip,
        take: limit,
      }),
      prisma.tag.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, page, limit);

    return {
      data,
      pagination,
    };
  }

  /**
   * Updates a tag by ID.
   * Regenerates slug if name changes.
   * @param id The ID of the tag to update.
   * @param data The data to update.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated tag.
   * @throws {NotFoundError} If the tag is not found.
   * @throws {ConflictError} If the updated name or slug conflicts with an existing tag.
   */
  async updateTag(
    id: string,
    data: UpdateTagInput,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Tag> {
    const existingTag = await prisma.tag.findUnique({ where: { id } });
    if (!existingTag) {
      throw new NotFoundError(i18n.__('tag.not_found', { id }), 'tag.not_found', { id });
    }

    const updateData: any = { ...data };
    if (data.name && data.name !== existingTag.name) {
      const existingTagByName = await prisma.tag.findUnique({ where: { name: data.name } });
      if (existingTagByName && existingTagByName.id !== id) {
        throw new ConflictError(i18n.__('tag.name_already_exists'), 'tag.name_already_exists');
      }
      // Regenerate slug if name changes
      const baseSlug = generateSlug(data.name);
      let slug = baseSlug;
      let counter = 0;
      let found = await prisma.tag.findUnique({ where: { slug } });
      while (found && found.id !== id) {
        counter++;
        slug = `${baseSlug}-${counter}`;
        found = await prisma.tag.findUnique({ where: { slug } });
      }
      updateData.slug = slug;
    }

    const updatedTag = await prisma.tag.update({
      where: { id },
      data: updateData,
    });
    await clearCache(`/api/v1/tags/${id}`); // Clear cache for specific tag
    await clearCache('/api/v1/tags*'); // Clear cache for all tags
    return updatedTag;
  }

  /**
   * Deletes a tag by ID.
   * @param id The ID of the tag to delete.
   * @param changedBy Optional: ID of the user who made the change.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The deleted tag.
   * @throws {NotFoundError} If the tag is not found.
   */
  async deleteTag(
    id: string,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Tag> {
    const existingTag = await prisma.tag.findUnique({ where: { id } });
    if (!existingTag) {
      throw new NotFoundError(i18n.__('tag.not_found', { id }), 'tag.not_found', { id });
    }
    const deletedTag = await prisma.tag.delete({ where: { id } });
    await clearCache(`/api/v1/tags/${id}`); // Clear cache for specific tag
    await clearCache('/api/v1/tags*'); // Clear cache for all tags
    return deletedTag;
  }

  async findById(id: string): Promise<Tag> {
    const tag = await this.model.findUnique({ where: { id } });
    if (!tag) {
      throw new NotFoundError(i18n.__('tag.not_found', { id }), 'tag.not_found', { id });
    }
    return tag;
  }
}
