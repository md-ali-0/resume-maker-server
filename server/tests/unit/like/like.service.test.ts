import { LikeService } from '../../../src/modules/like/like.service'
import { testUtils } from '../../setup'

// Mock all external dependencies
jest.mock('@config/db', () => ({
  like: {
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


describe('Like Service', () => {
  let likeService: LikeService
  let mockPrisma: any

  beforeEach(() => {
    likeService = new LikeService()
    mockPrisma = require('@config/db')
    jest.clearAllMocks()
  })

  describe('findById', () => {
    it('should return like by ID successfully', async () => {
      const likeId = 'test-like-id'
      mockPrisma.like.findUnique.mockResolvedValue(testUtils.mockLike)

      const result = await likeService.findById(likeId)

      expect(mockPrisma.like.findUnique).toHaveBeenCalledWith({ where: { id: likeId } })
      expect(result).toEqual(testUtils.mockLike)
    })

    it('should throw error if like not found', async () => {
      const likeId = 'non-existent-id'
      mockPrisma.like.findUnique.mockResolvedValue(null)

      await expect(likeService.findById(likeId)).rejects.toThrow('like.not_found')
      expect(mockPrisma.like.findUnique).toHaveBeenCalledWith({ where: { id: likeId } })
    })
  })
}) 