import { CategoryService } from '../../../src/modules/category/category.service'
import { testUtils } from '../../setup'

// Mock PrismaClient constructor
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    category: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  })),
  Role: {
    ADMIN: 'ADMIN',
    EDITOR: 'EDITOR',
    AUTHOR: 'AUTHOR',
    USER: 'USER'
  }
}))

// Mock dependencies
jest.mock('@config/i18n', () => ({ __: jest.fn((key) => key) }))
jest.mock('@config/redis', () => ({ get: jest.fn(), setex: jest.fn() }))
jest.mock('@config/winston', () => ({ debug: jest.fn(), warn: jest.fn() }))
jest.mock('@middlewares/cache.middleware', () => ({ clearCache: jest.fn() }))
jest.mock('@utils/audit-log.util', () => ({ AuditLogUtil: jest.fn().mockImplementation(() => ({ logAudit: jest.fn() })) }))

describe('Category Service', () => {
  let categoryService: CategoryService
  let mockPrisma: any

  beforeEach(() => {
    categoryService = new CategoryService()
    mockPrisma = require('@prisma/client').PrismaClient.mock.results[0].value
    jest.clearAllMocks()
  })

  describe('getCategoryById', () => {
    it('should return category by ID successfully', async () => {
      const categoryId = 'test-category-id'
      mockPrisma.category.findUnique.mockResolvedValue(testUtils.mockCategory)

      const result = await categoryService.findById(categoryId)

      expect(mockPrisma.category.findUnique).toHaveBeenCalledWith({ where: { id: categoryId } })
      expect(result).toEqual(testUtils.mockCategory)
    })
  })
}) 