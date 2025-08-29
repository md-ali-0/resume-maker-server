import { CommentService } from '../../../src/modules/comment/comment.service'
import { testUtils } from '../../setup'

// Mock all external dependencies
jest.mock('@config/db', () => ({
  comment: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  $on: jest.fn(),
}))

jest.mock('@config/i18n-compat', () => ({ __: jest.fn((key) => key) }))
jest.mock('@config/redis', () => ({ get: jest.fn(), setex: jest.fn() }))
jest.mock('@config/winston', () => ({ debug: jest.fn(), warn: jest.fn() }))
jest.mock('@middlewares/cache.middleware', () => ({ clearCache: jest.fn() }))
jest.mock('@utils/audit-log.util', () => ({ AuditLogUtil: jest.fn().mockImplementation(() => ({ logAudit: jest.fn() })) }))


describe('Comment Service', () => {
  let commentService: CommentService
  let mockPrisma: any

  beforeEach(() => {
    commentService = new CommentService()
    mockPrisma = require('@config/db')
    jest.clearAllMocks()
  })

  describe('getCommentById', () => {
    it('should return comment by ID successfully', async () => {
      const commentId = 'test-comment-id'
      mockPrisma.comment.findUnique.mockResolvedValue(testUtils.mockComment)

      const result = await commentService.findById(commentId)

      expect(mockPrisma.comment.findUnique).toHaveBeenCalledWith({ where: { id: commentId } })
      expect(result).toEqual(testUtils.mockComment)
    })

    it('should throw error if comment not found', async () => {
      const commentId = 'non-existent-id'
      mockPrisma.comment.findUnique.mockResolvedValue(null)

      await expect(commentService.findById(commentId)).rejects.toThrow('comment.not_found')
      expect(mockPrisma.comment.findUnique).toHaveBeenCalledWith({ where: { id: commentId } })
    })
  })
}) 