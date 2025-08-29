// Mock Prisma
jest.mock('@config/db', () => ({
  post: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  user: {
    findUnique: jest.fn(),
  },
  category: {
    findUnique: jest.fn(),
  },
  series: {
    findUnique: jest.fn(),
  },
  $on: jest.fn(),
}))

// Mock i18n
jest.mock('@config/i18n-compat', () => ({
  __: jest.fn((key: string) => key),
}))

// Mock other dependencies
jest.mock('@config/redis', () => ({
  get: jest.fn(),
  setex: jest.fn(),
}))

jest.mock('@config/winston', () => ({
  debug: jest.fn(),
  warn: jest.fn(),
}))

jest.mock('@jobs/queue', () => ({
  postPublishingQueue: {
    add: jest.fn(),
    remove: jest.fn(),
  },
}))

jest.mock('@middlewares/cache.middleware', () => ({
  clearCache: jest.fn(),
}))

jest.mock('@utils/audit-log.util', () => ({
  AuditLogUtil: jest.fn().mockImplementation(() => ({
    logAudit: jest.fn(),
  })),
}))

jest.mock('@utils/slug.util', () => ({
  generateSlug: jest.fn(() => 'test-slug'),
}))

import { PostStatus } from '@prisma/client'
import { PostService } from '../../../src/modules/post/post.service'

// Get the mocked Prisma instance
const mockPrisma = require('@config/db')

describe('Post Service', () => {
  let postService: PostService

  beforeEach(() => {
    postService = new PostService()
    jest.clearAllMocks()
  })

  describe('getPostById', () => {
    it('should return post by ID successfully', async () => {
      const postId = 'test-post-id'
      const mockPost = {
        id: postId,
        title: 'Test Post',
        content: 'Test content',
        status: PostStatus.PUBLISHED,
      }

      mockPrisma.post.findUnique.mockResolvedValue(mockPost)

      const result = await postService.getPostById(postId)

      expect(mockPrisma.post.findUnique).toHaveBeenCalledWith({
        where: { id: postId },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
      })
      expect(result).toEqual(mockPost)
    })

    it('should throw error if post not found', async () => {
      const postId = 'non-existent-id'

      mockPrisma.post.findUnique.mockResolvedValue(null)

      await expect(postService.getPostById(postId)).rejects.toThrow('post.not_found')
      expect(mockPrisma.post.findUnique).toHaveBeenCalledWith({
        where: { id: postId },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
      })
    })
  })

  describe('getAllPosts', () => {
    it('should return all posts with pagination', async () => {
      const mockPosts = [
        { id: '1', title: 'Post 1', status: PostStatus.PUBLISHED },
        { id: '2', title: 'Post 2', status: PostStatus.PUBLISHED },
      ]
      const totalItems = 2

      mockPrisma.post.findMany.mockResolvedValue(mockPosts)
      mockPrisma.post.count.mockResolvedValue(totalItems)

      const result = await postService.getAllPosts()

      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { AND: [{ status: 'PUBLISHED' }] },
            { deletedAt: null },
          ],
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockPosts)
      expect(result.pagination.total).toBe(totalItems)
    })
  })

  describe('searchPosts', () => {
    it('should search posts successfully', async () => {
      const query = 'test'
      const page = 1
      const limit = 10
      const mockPosts = [
        { id: '1', title: 'Test Post', status: PostStatus.PUBLISHED },
      ]
      const totalItems = 1

      mockPrisma.post.findMany.mockResolvedValue(mockPosts)
      mockPrisma.post.count.mockResolvedValue(totalItems)

      const result = await postService.searchPosts(query, { pagination: { page, limit } })

      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { content: { contains: query, mode: 'insensitive' } },
                { slug: { contains: query, mode: 'insensitive' } },
                { metaTitle: { contains: query, mode: 'insensitive' } },
                { metaDescription: { contains: query, mode: 'insensitive' } },
              ],
            },
            { AND: [{ status: 'PUBLISHED' }] },
            { deletedAt: null },
          ],
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockPosts)
      expect(result.pagination.total).toBe(totalItems)
    })
  })

  describe('getPostBySlug', () => {
    it('should return post by slug successfully', async () => {
      const slug = 'test-post-slug'
      const mockPost = {
        id: 'test-post-id',
        title: 'Test Post',
        slug: slug,
        content: 'Test content',
        status: PostStatus.PUBLISHED,
      }

      mockPrisma.post.findUnique.mockResolvedValue(mockPost)

      const result = await postService.getPostBySlug(slug)

      expect(mockPrisma.post.findUnique).toHaveBeenCalledWith({
        where: { slug },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
      })
      expect(result).toEqual(mockPost)
    })
  })

  describe('getPostsByAuthor', () => {
    it('should return posts by author successfully', async () => {
      const authorId = 'test-author-id'
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Post 1',
          authorId: authorId,
          status: PostStatus.PUBLISHED,
        },
        {
          id: 'post-2',
          title: 'Post 2',
          authorId: authorId,
          status: PostStatus.PUBLISHED,
        },
      ]

      mockPrisma.post.findMany.mockResolvedValue(mockPosts)
      mockPrisma.post.count.mockResolvedValue(2)

      const result = await postService.getPostsByAuthor(authorId, { page: 1, limit: 10 })

      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { authorId },
            { deletedAt: null },
          ],
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockPosts)
      expect(result.pagination.total).toBe(2)
    })
  })

  describe('getTrendingPosts', () => {
    it('should return trending posts successfully', async () => {
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Trending Post 1',
          views: 1000,
          likes: [{ id: 'like-1' }, { id: 'like-2' }],
          createdAt: new Date(),
        },
        {
          id: 'post-2',
          title: 'Trending Post 2',
          views: 500,
          likes: [{ id: 'like-3' }],
          createdAt: new Date(),
        },
      ]

      mockPrisma.post.findMany.mockResolvedValue(mockPosts)
      mockPrisma.post.count.mockResolvedValue(2)

      const result = await postService.getTrendingPosts({ page: 1, limit: 10, timePeriod: 'week' })

      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { createdAt: { gte: expect.any(Date) } },
            { deletedAt: null },
          ],
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
          likes: { select: { id: true } },
        },
        orderBy: { views: 'desc', createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockPosts)
      expect(result.pagination.total).toBe(2)
    })
  })

  describe('getFeaturedPosts', () => {
    it('should return featured posts successfully', async () => {
      const mockPosts = [
        {
          id: 'post-1',
          title: 'Featured Post 1',
          views: 150,
          likes: [{ id: 'like-1' }],
        },
        {
          id: 'post-2',
          title: 'Featured Post 2',
          views: 200,
          likes: [{ id: 'like-2' }, { id: 'like-3' }],
        },
      ]

      mockPrisma.post.findMany.mockResolvedValue(mockPosts)
      mockPrisma.post.count.mockResolvedValue(2)

      const result = await postService.getFeaturedPosts({ page: 1, limit: 10 })

      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              OR: [
                { views: { gte: 100 } },
                { likes: { some: {} } },
              ],
            },
            { deletedAt: null },
          ],
        },
        include: {
          author: { select: { id: true, name: true, email: true } },
          category: { select: { id: true, name: true } },
          series: { select: { id: true, name: true } },
          tags: { include: { tag: true } },
          featuredImage: { select: { id: true, url: true, filename: true } },
          likes: { select: { id: true } },
        },
        orderBy: { views: 'desc', createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockPosts)
      expect(result.pagination.total).toBe(2)
    })
  })
})
