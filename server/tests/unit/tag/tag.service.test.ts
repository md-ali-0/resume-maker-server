import { TagService } from '../../../src/modules/tag/tag.service'
import { testUtils } from '../../setup'

// Mock all external dependencies
jest.mock('@config/db', () => ({
  tag: {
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


describe('Tag Service', () => {
  let tagService: TagService
  let mockPrisma: any

  beforeEach(() => {
    tagService = new TagService()
    mockPrisma = require('@config/db')
    jest.clearAllMocks()
  })

  describe('findById', () => {
    it('should return tag by ID successfully', async () => {
      const tagId = 'test-tag-id'
      mockPrisma.tag.findUnique.mockResolvedValue(testUtils.mockTag)

      const result = await tagService.findById(tagId)

      expect(mockPrisma.tag.findUnique).toHaveBeenCalledWith({ where: { id: tagId } })
      expect(result).toEqual(testUtils.mockTag)
    })

    it('should throw error if tag not found', async () => {
      const tagId = 'non-existent-id'
      mockPrisma.tag.findUnique.mockResolvedValue(null)

      await expect(tagService.findById(tagId)).rejects.toThrow('tag.not_found')
      expect(mockPrisma.tag.findUnique).toHaveBeenCalledWith({ where: { id: tagId } })
    })
  })
}) 