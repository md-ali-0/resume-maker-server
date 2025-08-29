import i18n from '@config/i18n-compat';
import { BaseController } from '@core/base.controller';
import { errorResponse, paginatedResponse, successResponse } from '@core/response.util';
import type { Post } from '@prisma/client';
import type { Request, Response } from 'express';
import { PostService } from './post.service';
import { createPostSchema, updatePostSchema } from './post.validation';

export class PostController extends BaseController<Post> {
  private postService: PostService;

  constructor() {
    const postService = new PostService();
    super(postService);
    this.postService = postService;
  }

  /**
   * Get all posts with enhanced pagination, filtering, sorting, and field selection.
   */
  getAll = this.catchAsync(async (req: Request, res: Response) => {
    const { page, limit, search, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      searchTerm: search as string,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    const result = await this.postService.getAllPosts(filters);

    paginatedResponse(res, i18n.__('post.retrieve_all_success'), result);
  });

  /**
   * Get a single post by ID with optional field selection.
   */
  getById = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const fields = req.query.fields
      ? { include: (req.query.fields as string).split(',') }
      : undefined;

    const post = await this.postService.getPostById(id, fields);

    successResponse(res, 'Post fetched successfully', post);
  });

  /**
   * Get a single post by slug with optional field selection.
   */
  getBySlug = this.catchAsync(async (req: Request, res: Response) => {
    const { slug } = req.params;
    const fields = req.query.fields
      ? { include: (req.query.fields as string).split(',') }
      : undefined;

    const post = await this.postService.getPostBySlug(slug, fields);

    successResponse(res, 'Post fetched successfully', post);
  });

  /**
   * Create a new post.
   */
  create = this.catchAsync(async (req: Request, res: Response) => {
    const validatedData = createPostSchema.parse(req.body);

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.createPost(
      validatedData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post created successfully', post, 201);
  });

  /**
   * Update a post by ID.
   */
  update = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const validatedData = updatePostSchema.parse(req.body);

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.updatePost(
      id,
      validatedData,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post updated successfully', post);
  });

  /**
   * Soft delete a post by ID.
   */
  softDelete = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.softDeletePost(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post deleted successfully', post);
  });

  /**
   * Restore a soft-deleted post by ID.
   */
  restore = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.restorePost(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post restored successfully', post);
  });

  /**
   * Search posts with enhanced pagination and field selection.
   */
  search = this.catchAsync(async (req: Request, res: Response) => {
    const { query } = req.params;
    const { page, limit, search, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      searchTerm: search as string,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    const result = await this.postService.searchPosts(query, filters);

    paginatedResponse(res, 'Search results fetched successfully', result);
  });

  /**
   * Advanced search for posts with multiple search options.
   */
  advancedSearch = this.catchAsync(async (req: Request, res: Response) => {
    const { page, limit, search, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      searchTerm: search as string,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    if (!filters.searchTerm) {
      return errorResponse(res, 'Advanced search requires a searchTerm parameter', 400, {
        path: req.path,
        message: 'Advanced search requires a searchTerm parameter',
      });
    }

    const result = await this.postService.advancedSearch(filters);

    paginatedResponse(res, 'Advanced search results fetched successfully', result);
  });

  /**
   * Increment view count for a post.
   */
  incrementViewCount = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    await this.postService.incrementViewCount(id);

    successResponse(res, 'View count incremented successfully', undefined);
  });

  /**
   * Approve a post for publication.
   */
  approve = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.approvePost(
      id,
      req.user.id,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post approved successfully', post);
  });

  /**
   * Reject a post with feedback.
   */
  reject = this.catchAsync(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { feedback } = req.body;

    if (!req.user?.id) {
      return errorResponse(res, 'User not authenticated', 401);
    }

    const post = await this.postService.rejectPost(
      id,
      req.user.id,
      feedback,
      req.ip,
      req.headers['user-agent'],
    );

    successResponse(res, 'Post rejected successfully', post);
  });

  /**
   * Get posts by a specific author.
   */
  getPostsByAuthor = this.catchAsync(async (req: Request, res: Response) => {
    const { authorId } = req.params;
    const { page, limit, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    const result = await this.postService.getPostsByAuthor(authorId, filters);

    paginatedResponse(res, i18n.__('post.author_posts_success'), result);
  });

  /**
   * Get trending posts based on views, likes, and recent activity.
   */
  getTrendingPosts = this.catchAsync(async (req: Request, res: Response) => {
    const { page, limit, timePeriod, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      timePeriod: timePeriod as 'day' | 'week' | 'month',
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    const result = await this.postService.getTrendingPosts(filters);

    paginatedResponse(res, i18n.__('post.trending_posts_success'), result);
  });

  /**
   * Get featured posts (posts with high engagement).
   */
  getFeaturedPosts = this.catchAsync(async (req: Request, res: Response) => {
    const { page, limit, sortBy, sortOrder, includeDeleted } = req.query as any;

    const filters = {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 10,
      sortBy: sortBy as string,
      sortOrder: sortOrder as 'asc' | 'desc',
      delete: includeDeleted ? 'YES' : 'NO',
    };

    const result = await this.postService.getFeaturedPosts(filters);

    paginatedResponse(res, i18n.__('post.featured_posts_success'), result);
  });
}
