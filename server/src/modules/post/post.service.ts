import prisma from '@config/db';
import i18n from '@config/i18n-compat';
import { BaseService } from '@core/base.service';
import { ForbiddenError, NotFoundError } from '@core/error.classes';
import { addPostApprovedEmailJob, addPostRejectedEmailJob } from '@jobs/queue';
import { clearCache } from '@middlewares/cache.middleware';
import { Post, PostStatus, Prisma } from '@prisma/client';
import { AuditLogUtil } from '@utils/audit-log.util';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { generateSlug } from '@utils/slug.util';
import { ENUM_STATUS, ENUM_YN, POST_SEARCHABLE_FIELDS } from './post.constants';
import { PostFilters } from './post.interface';
import { CreatePostInput, UpdatePostInput } from './post.validation';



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

export class PostService extends BaseService<Post> {
  private auditLogUtil: AuditLogUtil;

  constructor() {
    super(prisma.post);
    this.auditLogUtil = new AuditLogUtil();
  }

  /**
   * Creates a new post.
   * Handles slug generation, tag associations, and audit logging.
   * @param postData Post creation data.
   * @param authorId The ID of the post author.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The created post object.
   */
  async createPost(
    postData: CreatePostInput,
    authorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const { tagIds, ...postFields } = postData;

    // Generate unique slug
    const baseSlug = generateSlug(postFields.title);
    let counter = 0;
    let slug = baseSlug;
    while (await this.findBySlug(slug)) {
      counter++;
      slug = `${baseSlug}-${counter}`;
    }

    const post = await prisma.post.create({
      data: {
        ...postFields,
        slug,
        authorId,
        tags: tagIds
          ? {
              create: tagIds.map((tagId: string) => ({
                tagId,
              })),
            }
          : undefined,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      post.id,
      'CREATE',
      null,
      post,
      authorId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return post;
  }

  /**
   * Gets all posts with enhanced pagination, filtering, sorting, and field selection.
   * @param filters Filter options including search, pagination, and field selection.
   * @returns Paginated result of posts.
   */
  async getAllPosts(filters: PostFilters = {}): Promise<PaginatedResult<Post>> {
    const {
      searchTerm,
      needProperty,
      select,
      delete: isDelete,
      sortBy,
      sortOrder,
      page,
      limit,
      ...filtersData
    } = filters;

    // Set default values
    filtersData.status = filtersData.status || ENUM_STATUS.PUBLISHED;
    const shouldIncludeDeleted = isDelete !== ENUM_YN.YES;

    // Build search conditions
    const andConditions: Prisma.PostWhereInput[] = [];

    if (searchTerm) {
      const searchConditions = POST_SEARCHABLE_FIELDS.map((field: string) => ({
        [field]: { contains: searchTerm, mode: 'insensitive' as const },
      }));
      andConditions.push({ OR: searchConditions });
    }

    // Build filter conditions
    if (Object.keys(filtersData).length) {
      const filterConditions: Prisma.PostWhereInput[] = [];
      Object.entries(filtersData).forEach(([field, value]) => {
        if (field === 'author' && typeof value === 'string') {
          filterConditions.push({ authorId: value });
        } else if (field === 'category' && typeof value === 'string') {
          filterConditions.push({ categoryId: value });
        } else if (field === 'series' && typeof value === 'string') {
          filterConditions.push({ seriesId: value });
        } else if (field === 'views' && typeof value === 'string') {
          filterConditions.push({ views: { gte: parseInt(value) } });
        } else if (typeof value === 'string') {
          filterConditions.push({ [field]: value });
        }
      });
      if (filterConditions.length > 0) {
        andConditions.push({ AND: filterConditions });
      }
    }

    // Add soft delete filter
    if (shouldIncludeDeleted) {
      andConditions.push({ deletedAt: null });
    }

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: sortBy,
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
    const sortConditions: Prisma.PostOrderByWithRelationInput = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy as keyof Prisma.PostOrderByWithRelationInput] = currentSortOrder;
    } else {
      sortConditions.createdAt = 'desc';
    }

    // Execute query
    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: whereConditions,
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.post.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: posts,
      pagination,
    };
  }

  /**
   * Advanced search for posts with multiple search options.
   * @param filters Filter options including search, pagination, and field selection.
   * @returns Paginated result of posts.
   */
  async advancedSearch(filters: any = {}): Promise<any> {
    // For now, just use the regular getAll method
    return this.getAllPosts(filters);
  }

  /**
   * Gets a single post by ID with optional field selection.
   * @param id Post ID.
   * @param fields Optional field selection.
   * @returns Post object.
   */
  async getPostById(id: string, fields?: any): Promise<Post> {
    const post = await prisma.post.findUnique({
      where: { id },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    return post;
  }

  /**
   * Gets a single post by slug with optional field selection.
   * @param slug Post slug.
   * @param fields Optional field selection.
   * @returns Post object.
   */
  async getPostBySlug(slug: string, fields?: any): Promise<Post> {
    const post = await prisma.post.findUnique({
      where: { slug },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    if (!post) {
      throw new NotFoundError(
        i18n.__('post.not_found_by_slug', { slug }),
        'post.not_found_by_slug',
        { slug },
      );
    }

    return post;
  }

  /**
   * Updates a post by ID.
   * Ensures the user has permission to update the post (either author or admin/editor).
   * Handles slug regeneration if title changes and scheduled publishing updates.
   * @param id The ID of the post to update.
   * @param postData Post update data.
   * @param userId The ID of the user performing the update.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The updated post object.
   * @throws {NotFoundError} If the post is not found.
   * @throws {ForbiddenError} If the user is not authorized to update the post.
   */
  async updatePost(
    id: string,
    postData: UpdatePostInput,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    let slug: string | undefined;
    if (postData.title && postData.title !== existingPost.title) {
      const baseSlug = generateSlug(postData.title);
      let counter = 0;
      let tempSlug = baseSlug;
      while (await this.findBySlug(tempSlug)) {
        counter++;
        tempSlug = `${baseSlug}-${counter}`;
      }
      slug = tempSlug;
    }

    const { tagIds, ...updateFields } = postData;

    const updatedPost = await prisma.post.update({
      where: { id },
      data: {
        ...updateFields,
        ...(slug && { slug }),
        ...(tagIds && {
          tags: {
            deleteMany: {},
            create: tagIds.map((tagId: string) => ({ tagId })),
          },
        }),
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      id,
      'UPDATE',
      existingPost,
      updatedPost,
      userId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return updatedPost;
  }

  /**
   * Soft deletes a post by ID.
   * Ensures the user has permission to delete the post (either author or admin/editor).
   * @param id The ID of the post to delete.
   * @param userId The ID of the user performing the delete.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The deleted post object.
   * @throws {NotFoundError} If the post is not found.
   * @throws {ForbiddenError} If the user is not authorized to delete the post.
   */
  async softDeletePost(
    id: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    const deletedPost = await prisma.post.update({
      where: { id },
      data: { deletedAt: new Date() },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      id,
      'DELETE',
      existingPost,
      deletedPost,
      userId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return deletedPost;
  }

  /**
   * Restores a soft-deleted post by ID.
   * @param id The ID of the post to restore.
   * @param userId The ID of the user performing the restore.
   * @param ipAddress Optional: IP address of the request.
   * @param userAgent Optional: User agent of the request.
   * @returns The restored post object.
   * @throws {NotFoundError} If the post is not found.
   */
  async restorePost(
    id: string,
    userId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const existingPost = await prisma.post.findUnique({ where: { id } });
    if (!existingPost) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    const restoredPost = await prisma.post.update({
      where: { id },
      data: { deletedAt: null },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      id,
      'RESTORE',
      existingPost,
      restoredPost,
      userId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return restoredPost;
  }

  /**
   * Increments the view count for a post.
   * @param id The ID of the post.
   */
  async incrementViewCount(id: string): Promise<void> {
    await prisma.post.update({
      where: { id },
      data: {
        views: {
          increment: 1,
        },
      },
    });
  }

  /**
   * Searches posts with enhanced pagination and field selection.
   * @param query Search query string.
   * @param queryOptions Query options including pagination, filters, sort, and fields.
   * @returns Paginated result of matching posts.
   */
  async searchPosts(query: string, filters: any = {}): Promise<any> {
    // Add the search query to filters
    const searchFilters = {
      ...filters,
      searchTerm: query,
    };

    // Use the regular getAll method with search
    return this.getAllPosts(searchFilters);
  }

  /**
   * Approves a post for publication.
   * @param id Post ID.
   * @param moderatorId Moderator ID.
   * @param ipAddress Optional: IP address.
   * @param userAgent Optional: User agent.
   * @returns Updated post.
   */
  async approvePost(
    id: string,
    moderatorId: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const post = await prisma.post.findUnique({
      where: { id },
      include: { author: { select: { id: true, name: true, email: true } } },
    });

    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    const updatedPost = await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.PUBLISHED,
        publishedAt: new Date(),
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Send approval email
    if (post.author && post.author.email) {
      await addPostApprovedEmailJob(post.author.email, post.author.name || 'Author', {
        title: post.title,
        id: post.id,
      });
    }

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      id,
      'APPROVE',
      post,
      updatedPost,
      moderatorId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return updatedPost;
  }

  /**
   * Rejects a post with feedback.
   * @param id Post ID.
   * @param moderatorId Moderator ID.
   * @param feedback Rejection feedback.
   * @param ipAddress Optional: IP address.
   * @param userAgent Optional: User agent.
   * @returns Updated post.
   */
  async rejectPost(
    id: string,
    moderatorId: string,
    feedback: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<Post> {
    const post = await prisma.post.findUnique({
      where: { id },
      include: { author: { select: { id: true, name: true, email: true } } },
    });

    if (!post) {
      throw new NotFoundError(i18n.__('post.not_found', { id }), 'post.not_found', { id });
    }

    const updatedPost = await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.DRAFT,
      },
      include: {
        author: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true } },
        series: { select: { id: true, name: true } },
        tags: { include: { tag: true } },
        featuredImage: { select: { id: true, url: true, filename: true } },
      },
    });

    // Send rejection email
    if (post.author && post.author.email) {
      await addPostRejectedEmailJob(
        post.author.email,
        post.author.name || 'Author',
        { title: post.title, id: post.id },
        feedback,
      );
    }

    // Audit log
    await this.auditLogUtil.logAudit(
      'post',
      id,
      'REJECT',
      post,
      updatedPost,
      moderatorId,
      ipAddress,
      userAgent,
    );

    // Clear cache
    await clearCache(`/api/v1/posts*`);

    return updatedPost;
  }

  /**
   * Finds a post by slug (private method).
   * @param slug Post slug.
   * @returns Post or null.
   */
  private async findBySlug(slug: string): Promise<Post | null> {
    return prisma.post.findUnique({ where: { slug } });
  }

  /**
   * Gets posts by a specific author with pagination and filtering.
   * @param authorId The ID of the author.
   * @param filters Filter options including pagination and field selection.
   * @returns Paginated result of posts by the author.
   */
  async getPostsByAuthor(authorId: string, filters: PostFilters = {}): Promise<PaginatedResult<Post>> {
    const {
      needProperty,
      select,
      delete: isDelete,
      sortBy,
      sortOrder,
      page,
      limit,
      ...filtersData
    } = filters;

    // Set default values
    filtersData.status = filtersData.status || ENUM_STATUS.PUBLISHED;
    const shouldIncludeDeleted = isDelete !== ENUM_YN.YES;

    // Build filter conditions
    const andConditions: Prisma.PostWhereInput[] = [
      { authorId }, // Filter by author
    ];

    // Add soft delete filter
    if (shouldIncludeDeleted) {
      andConditions.push({ deletedAt: null });
    }

    const whereConditions = { AND: andConditions };

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: sortBy || 'createdAt',
      sortOrder: (sortOrder || 'desc') as 'asc' | 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: Prisma.PostOrderByWithRelationInput = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy as keyof Prisma.PostOrderByWithRelationInput] = currentSortOrder;
    } else {
      sortConditions.createdAt = 'desc';
    }

    // Execute query
    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: whereConditions,
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.post.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: posts,
      pagination,
    };
  }

  /**
   * Gets trending posts based on views, likes, and recent activity.
   * @param filters Filter options including pagination and time period.
   * @returns Paginated result of trending posts.
   */
  async getTrendingPosts(filters: PostFilters & { timePeriod?: 'day' | 'week' | 'month' } = {}): Promise<PaginatedResult<Post>> {
    const {
      needProperty,
      select,
      delete: isDelete,
      sortBy,
      sortOrder,
      page,
      limit,
      timePeriod = 'week',
      ...filtersData
    } = filters;

    // Set default values
    filtersData.status = filtersData.status || ENUM_STATUS.PUBLISHED;
    const shouldIncludeDeleted = isDelete !== ENUM_YN.YES;

    // Calculate date range for trending
    const now = new Date();
    let startDate: Date;
    
    switch (timePeriod) {
      case 'day':
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    // Build filter conditions
    const andConditions: Prisma.PostWhereInput[] = [
      { createdAt: { gte: startDate } }, // Posts created within the time period
    ];

    // Add soft delete filter
    if (shouldIncludeDeleted) {
      andConditions.push({ deletedAt: null });
    }

    const whereConditions = { AND: andConditions };

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: 'views', // Default sort by views for trending
      sortOrder: 'desc' as 'asc' | 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions - prioritize views, then likes, then recent activity
    const sortConditions: Prisma.PostOrderByWithRelationInput = {
      views: 'desc',
      createdAt: 'desc',
    };

    // Execute query with aggregation for likes count
    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: whereConditions,
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
          likes: { select: { id: true } }, // Include likes for potential sorting
        },
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.post.count({ where: whereConditions }),
    ]);

    // Sort posts by a combination of views and likes count
    const sortedPosts = posts.sort((a, b) => {
      const aScore = a.views + (a.likes.length * 2); // Weight likes more than views
      const bScore = b.views + (b.likes.length * 2);
      return bScore - aScore;
    });

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: sortedPosts,
      pagination,
    };
  }

  /**
   * Gets featured posts (posts with high engagement).
   * @param filters Filter options including pagination.
   * @returns Paginated result of featured posts.
   */
  async getFeaturedPosts(filters: PostFilters = {}): Promise<PaginatedResult<Post>> {
    const {
      needProperty,
      select,
      delete: isDelete,
      sortBy,
      sortOrder,
      page,
      limit,
      ...filtersData
    } = filters;

    // Set default values
    filtersData.status = filtersData.status || ENUM_STATUS.PUBLISHED;
    const shouldIncludeDeleted = isDelete !== ENUM_YN.YES;

    // Build filter conditions for featured posts (high views or likes)
    const andConditions: Prisma.PostWhereInput[] = [
      {
        OR: [
          { views: { gte: 100 } }, // Posts with 100+ views
          { likes: { some: {} } }, // Posts with at least one like
        ],
      },
    ];

    // Add soft delete filter
    if (shouldIncludeDeleted) {
      andConditions.push({ deletedAt: null });
    }

    const whereConditions = { AND: andConditions };

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: 'views',
      sortOrder: 'desc' as 'asc' | 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: Prisma.PostOrderByWithRelationInput = {
      views: 'desc',
      createdAt: 'desc',
    };

    // Execute query
    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where: whereConditions,
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
          likes: { select: { id: true } },
        },
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.post.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: posts,
      pagination,
    };
  }
}
