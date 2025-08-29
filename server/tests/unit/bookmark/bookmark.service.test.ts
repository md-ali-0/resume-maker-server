import { BookmarkService } from '@modules/bookmark/bookmark.service'
import { testUtils } from '../../setup'

// Mock all external dependencies
jest.mock('@config/db', () => ({
  bookmark: {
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
jest.mock('@jobs/queue', () => ({ bookmarkQueue: { add: jest.fn(), remove: jest.fn() } }))
jest.mock('@middlewares/cache.middleware', () => ({ clearCache: jest.fn() }))
jest.mock('@utils/audit-log.util', () => ({ AuditLogUtil: jest.fn().mockImplementation(() => ({ logAudit: jest.fn() })) }))


describe('Bookmark Service', () => {
  let bookmarkService: BookmarkService
  let mockPrisma: any

  beforeEach(() => {
    bookmarkService = new BookmarkService()
    mockPrisma = require('@config/db')
    jest.clearAllMocks()
  })

  describe('findById', () => {
    it('should return bookmark by ID successfully', async () => {
      const bookmarkId = 'test-bookmark-id'
      mockPrisma.bookmark.findUnique.mockResolvedValue(testUtils.mockBookmark)

      const result = await bookmarkService.findById(bookmarkId)

      expect(mockPrisma.bookmark.findUnique).toHaveBeenCalledWith({ where: { id: bookmarkId } })
      expect(result).toEqual(testUtils.mockBookmark)
    })

    it('should return null if bookmark not found', async () => {
      const bookmarkId = 'non-existent-id'
      mockPrisma.bookmark.findUnique.mockResolvedValue(null)

      const result = await bookmarkService.findById(bookmarkId)

      expect(mockPrisma.bookmark.findUnique).toHaveBeenCalledWith({ where: { id: bookmarkId } })
      expect(result).toBeNull()
    })
  })
}) 