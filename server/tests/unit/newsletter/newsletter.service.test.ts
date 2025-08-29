// Mock Prisma
jest.mock('@config/db', () => ({
  newsletter: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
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

jest.mock('@middlewares/cache.middleware', () => ({
  clearCache: jest.fn(),
}))

jest.mock('@utils/audit-log.util', () => ({
  AuditLogUtil: jest.fn().mockImplementation(() => ({
    logAudit: jest.fn(),
  })),
}))

import { NewsletterService } from '../../../src/modules/newsletter/newsletter.service'

// Get the mocked Prisma instance
const mockPrisma = require('@config/db')

describe('Newsletter Service', () => {
  let newsletterService: NewsletterService

  beforeEach(() => {
    newsletterService = new NewsletterService()
    jest.clearAllMocks()
  })

  describe('subscribe', () => {
    it('should create new subscription successfully', async () => {
      const subscriptionData = {
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        source: 'website',
        preferences: {
          weeklyDigest: true,
          breakingNews: false,
        },
      }

      const mockSubscription = {
        id: 'newsletter-id',
        ...subscriptionData,
        isActive: true,
        subscribedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(null)
      mockPrisma.newsletter.create.mockResolvedValue(mockSubscription)

      const result = await newsletterService.subscribe(subscriptionData)

      expect(mockPrisma.newsletter.findUnique).toHaveBeenCalledWith({
        where: { email: subscriptionData.email },
      })
      expect(mockPrisma.newsletter.create).toHaveBeenCalledWith({
        data: {
          ...subscriptionData,
          ipAddress: undefined,
          userAgent: undefined,
        },
      })
      expect(result).toEqual(mockSubscription)
    })

    it('should reactivate existing inactive subscription', async () => {
      const subscriptionData = {
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        source: 'website',
        preferences: {
          weeklyDigest: true,
          breakingNews: false,
        },
      }

      const existingSubscription = {
        id: 'newsletter-id',
        email: 'test@example.com',
        isActive: false,
        unsubscribedAt: new Date(),
      }

      const reactivatedSubscription = {
        ...existingSubscription,
        isActive: true,
        unsubscribedAt: null,
        firstName: 'John',
        lastName: 'Doe',
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(existingSubscription)
      mockPrisma.newsletter.update.mockResolvedValue(reactivatedSubscription)

      const result = await newsletterService.subscribe(subscriptionData)

      expect(mockPrisma.newsletter.update).toHaveBeenCalledWith({
        where: { email: subscriptionData.email },
        data: {
          isActive: true,
          unsubscribedAt: null,
          firstName: subscriptionData.firstName,
          lastName: subscriptionData.lastName,
          source: subscriptionData.source,
          preferences: subscriptionData.preferences,
          ipAddress: undefined,
          userAgent: undefined,
          updatedAt: expect.any(Date),
        },
      })
      expect(result).toEqual(reactivatedSubscription)
    })

    it('should throw conflict error for already active subscription', async () => {
      const subscriptionData = {
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
      }

      const existingSubscription = {
        id: 'newsletter-id',
        email: 'test@example.com',
        isActive: true,
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(existingSubscription)

      await expect(newsletterService.subscribe(subscriptionData)).rejects.toThrow('newsletter.already_subscribed')
    })
  })

  describe('unsubscribe', () => {
    it('should unsubscribe successfully', async () => {
      const unsubscribeData = {
        email: 'test@example.com',
        reason: 'No longer interested',
      }

      const existingSubscription = {
        id: 'newsletter-id',
        email: 'test@example.com',
        isActive: true,
        preferences: {},
      }

      const unsubscribedSubscription = {
        ...existingSubscription,
        isActive: false,
        unsubscribedAt: new Date(),
        preferences: {
          unsubscriptionReason: 'No longer interested',
        },
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(existingSubscription)
      mockPrisma.newsletter.update.mockResolvedValue(unsubscribedSubscription)

      const result = await newsletterService.unsubscribe(unsubscribeData)

      expect(mockPrisma.newsletter.update).toHaveBeenCalledWith({
        where: { email: unsubscribeData.email },
        data: {
          isActive: false,
          unsubscribedAt: expect.any(Date),
          preferences: {
            ...existingSubscription.preferences,
            unsubscriptionReason: unsubscribeData.reason,
          },
          ipAddress: undefined,
          userAgent: undefined,
        },
      })
      expect(result).toEqual(unsubscribedSubscription)
    })

    it('should throw not found error for non-existent subscription', async () => {
      const unsubscribeData = {
        email: 'test@example.com',
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(null)

      await expect(newsletterService.unsubscribe(unsubscribeData)).rejects.toThrow('newsletter.not_found')
    })

    it('should throw conflict error for already unsubscribed subscription', async () => {
      const unsubscribeData = {
        email: 'test@example.com',
      }

      const existingSubscription = {
        id: 'newsletter-id',
        email: 'test@example.com',
        isActive: false,
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(existingSubscription)

      await expect(newsletterService.unsubscribe(unsubscribeData)).rejects.toThrow('newsletter.already_unsubscribed')
    })
  })

  describe('getByEmail', () => {
    it('should return subscription by email successfully', async () => {
      const email = 'test@example.com'
      const mockSubscription = {
        id: 'newsletter-id',
        email,
        firstName: 'John',
        lastName: 'Doe',
        isActive: true,
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(mockSubscription)

      const result = await newsletterService.getByEmail(email)

      expect(mockPrisma.newsletter.findUnique).toHaveBeenCalledWith({
        where: { email },
      })
      expect(result).toEqual(mockSubscription)
    })

    it('should throw not found error for non-existent subscription', async () => {
      const email = 'test@example.com'

      mockPrisma.newsletter.findUnique.mockResolvedValue(null)

      await expect(newsletterService.getByEmail(email)).rejects.toThrow('newsletter.not_found')
    })
  })

  describe('getAllSubscriptions', () => {
    it('should return all subscriptions with pagination', async () => {
      const mockSubscriptions = [
        {
          id: 'newsletter-1',
          email: 'test1@example.com',
          isActive: true,
        },
        {
          id: 'newsletter-2',
          email: 'test2@example.com',
          isActive: true,
        },
      ]

      mockPrisma.newsletter.findMany.mockResolvedValue(mockSubscriptions)
      mockPrisma.newsletter.count.mockResolvedValue(2)

      const result = await newsletterService.getAllSubscriptions({
        page: 1,
        limit: 10,
      })

      expect(mockPrisma.newsletter.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { subscribedAt: 'desc' },
        skip: 0,
        take: 10,
      })
      expect(result.data).toEqual(mockSubscriptions)
      expect(result.pagination.total).toBe(2)
    })

    it('should filter by active status', async () => {
      mockPrisma.newsletter.findMany.mockResolvedValue([])
      mockPrisma.newsletter.count.mockResolvedValue(0)

      await newsletterService.getAllSubscriptions({
        isActive: true,
      })

      expect(mockPrisma.newsletter.findMany).toHaveBeenCalledWith({
        where: {
          AND: [{ isActive: true }],
        },
        orderBy: { subscribedAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })

    it('should search by email, firstName, or lastName', async () => {
      mockPrisma.newsletter.findMany.mockResolvedValue([])
      mockPrisma.newsletter.count.mockResolvedValue(0)

      await newsletterService.getAllSubscriptions({
        search: 'john',
      })

      expect(mockPrisma.newsletter.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              OR: [
                { email: { contains: 'john', mode: 'insensitive' } },
                { firstName: { contains: 'john', mode: 'insensitive' } },
                { lastName: { contains: 'john', mode: 'insensitive' } },
              ],
            },
          ],
        },
        orderBy: { subscribedAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })
  })

  describe('getStatistics', () => {
    it('should return newsletter statistics', async () => {
      mockPrisma.newsletter.count
        .mockResolvedValueOnce(100) // totalSubscribers
        .mockResolvedValueOnce(80) // activeSubscribers
        .mockResolvedValueOnce(20) // inactiveSubscribers
        .mockResolvedValueOnce(10) // subscriptionsThisMonth
        .mockResolvedValueOnce(5) // subscriptionsThisWeek

      const result = await newsletterService.getStatistics()

      expect(result).toEqual({
        totalSubscribers: 100,
        activeSubscribers: 80,
        inactiveSubscribers: 20,
        subscriptionsThisMonth: 10,
        subscriptionsThisWeek: 5,
      })
    })
  })

  describe('updatePreferences', () => {
    it('should update preferences successfully', async () => {
      const email = 'test@example.com'
      const updateData = {
        firstName: 'Jane',
        lastName: 'Smith',
        preferences: {
          weeklyDigest: false,
          breakingNews: true,
        },
      }

      const existingSubscription = {
        id: 'newsletter-id',
        email,
        firstName: 'John',
        preferences: {
          weeklyDigest: true,
        },
      }

      const updatedSubscription = {
        ...existingSubscription,
        firstName: 'Jane',
        preferences: {
          weeklyDigest: false,
          breakingNews: true,
        },
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(existingSubscription)
      mockPrisma.newsletter.update.mockResolvedValue(updatedSubscription)

      const result = await newsletterService.updatePreferences(email, updateData)

      expect(mockPrisma.newsletter.update).toHaveBeenCalledWith({
        where: { email },
        data: {
          firstName: updateData.firstName,
          lastName: updateData.lastName,
          preferences: {
            ...existingSubscription.preferences,
            ...updateData.preferences,
          },
          ipAddress: undefined,
          userAgent: undefined,
        },
      })
      expect(result).toEqual(updatedSubscription)
    })

    it('should throw not found error for non-existent subscription', async () => {
      const email = 'test@example.com'
      const updateData = {
        firstName: 'Jane',
      }

      mockPrisma.newsletter.findUnique.mockResolvedValue(null)

      await expect(newsletterService.updatePreferences(email, updateData)).rejects.toThrow('newsletter.not_found')
    })
  })
}) 