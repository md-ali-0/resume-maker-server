import { SeriesService } from '../../../src/modules/series/series.service'
import { testUtils } from '../../setup'

// Mock all external dependencies
jest.mock('@config/db', () => ({
  series: {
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


describe('Series Service', () => {
  let seriesService: SeriesService
  let mockPrisma: any

  beforeEach(() => {
    seriesService = new SeriesService()
    mockPrisma = require('@config/db')
    jest.clearAllMocks()
  })

  describe('findById', () => {
    it('should return series by ID successfully', async () => {
      const seriesId = 'test-series-id'
      mockPrisma.series.findUnique.mockResolvedValue(testUtils.mockSeries)

      const result = await seriesService.findById(seriesId)

      expect(mockPrisma.series.findUnique).toHaveBeenCalledWith({ where: { id: seriesId } })
      expect(result).toEqual(testUtils.mockSeries)
    })

    it('should throw error if series not found', async () => {
      const seriesId = 'non-existent-id'
      mockPrisma.series.findUnique.mockResolvedValue(null)

      await expect(seriesService.findById(seriesId)).rejects.toThrow('series.not_found')
      expect(mockPrisma.series.findUnique).toHaveBeenCalledWith({ where: { id: seriesId } })
    })
  })
}) 