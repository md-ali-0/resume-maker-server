// Mock Prisma
jest.mock('@config/db', () => ({
  contact: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    groupBy: jest.fn(),
  },
  user: {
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

jest.mock('@middlewares/cache.middleware', () => ({
  clearCache: jest.fn(),
}))

jest.mock('@utils/audit-log.util', () => ({
  AuditLogUtil: jest.fn().mockImplementation(() => ({
    logAudit: jest.fn(),
  })),
}))

jest.mock('@services/email.service', () => ({
  EmailService: jest.fn().mockImplementation(() => ({
    sendEmail: jest.fn(),
  })),
}))

import { ContactService } from '../../../src/modules/contact/contact.service'

// Get the mocked instances
const mockPrisma = require('@config/db')
const mockEmailService = require('@services/email.service')

describe('Contact Service', () => {
  let contactService: ContactService

  beforeEach(() => {
    contactService = new ContactService()
    jest.clearAllMocks()
  })

  describe('submitContact', () => {
    it('should create contact and send emails successfully', async () => {
      const contactData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        phone: '+1234567890',
        company: 'Test Company',
        category: 'general',
        source: 'website',
      }

      const mockContact = {
        id: 'contact-id',
        ...contactData,
        priority: 'normal',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      mockPrisma.contact.create.mockResolvedValue(mockContact)
      mockEmailService.EmailService.prototype.sendEmail.mockResolvedValue(undefined)

      const result = await contactService.submitContact(
        contactData,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockPrisma.contact.create).toHaveBeenCalledWith({
        data: {
          ...contactData,
          ipAddress: '192.168.1.1',
          userAgent: 'Mozilla/5.0...',
        },
      })

      // Verify email service was called twice (admin notification + user confirmation)
      expect(mockEmailService.EmailService.prototype.sendEmail).toHaveBeenCalledTimes(2)

      expect(result).toEqual(mockContact)
    })

    it('should handle email sending failures gracefully', async () => {
      const contactData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        category: 'general',
      }

      const mockContact = {
        id: 'contact-id',
        ...contactData,
        priority: 'normal',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      mockPrisma.contact.create.mockResolvedValue(mockContact)
      mockEmailService.EmailService.prototype.sendEmail.mockRejectedValue(new Error('Email failed'))

      // Should not throw error even if email fails
      const result = await contactService.submitContact(contactData)

      expect(mockPrisma.contact.create).toHaveBeenCalled()
      expect(result).toEqual(mockContact)
    })

    it('should work with minimal required data', async () => {
      const contactData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const mockContact = {
        id: 'contact-id',
        ...contactData,
        phone: null,
        company: null,
        category: 'general',
        source: null,
        priority: 'normal',
        status: 'new',
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      mockPrisma.contact.create.mockResolvedValue(mockContact)

      const result = await contactService.submitContact(contactData)

      expect(mockPrisma.contact.create).toHaveBeenCalledWith({
        data: {
          ...contactData,
          ipAddress: undefined,
          userAgent: undefined,
        },
      })

      expect(result).toEqual(mockContact)
    })
  })

  describe('replyToContact', () => {
    it('should reply to contact and send email successfully', async () => {
      const contactId = 'contact-id'
      const replyData = {
        replyMessage: 'Thank you for your message. Here is our response.',
        adminNotes: 'Standard support response sent',
      }
      const adminId = 'admin-id'

      const existingContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'Original message',
        status: 'new',
      }

      const updatedContact = {
        ...existingContact,
        status: 'replied',
        repliedAt: new Date(),
        repliedBy: adminId,
        adminNotes: replyData.adminNotes,
      }

      const mockAdmin = {
        id: adminId,
        name: 'Admin User',
        email: 'admin@example.com',
      }

      mockPrisma.contact.findUnique.mockResolvedValue(existingContact)
      mockPrisma.contact.update.mockResolvedValue(updatedContact)
      mockPrisma.user.findUnique.mockResolvedValue(mockAdmin)
      mockEmailService.EmailService.prototype.sendEmail.mockResolvedValue(undefined)

      const result = await contactService.replyToContact(
        contactId,
        replyData,
        adminId,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockPrisma.contact.update).toHaveBeenCalledWith({
        where: { id: contactId },
        data: {
          status: 'replied',
          repliedAt: expect.any(Date),
          repliedBy: adminId,
          adminNotes: replyData.adminNotes,
        },
      })

      expect(mockEmailService.EmailService.prototype.sendEmail).toHaveBeenCalledWith({
        to: existingContact.email,
        subject: `Re: ${existingContact.subject}`,
        template: 'contact-reply',
        context: {
          contactName: existingContact.name,
          originalSubject: existingContact.subject,
          originalMessage: existingContact.message,
          replyMessage: replyData.replyMessage,
          adminName: mockAdmin.name,
          adminEmail: mockAdmin.email,
          replyDate: expect.any(String),
          contactId: contactId,
        },
      })

      expect(result).toEqual(updatedContact)
    })

    it('should throw error for non-existent contact', async () => {
      const contactId = 'non-existent-id'
      const replyData = {
        replyMessage: 'Test reply',
      }
      const adminId = 'admin-id'

      mockPrisma.contact.findUnique.mockResolvedValue(null)

      await expect(
        contactService.replyToContact(contactId, replyData, adminId)
      ).rejects.toThrow('contact.not_found')
    })

    it('should handle email sending failure gracefully', async () => {
      const contactId = 'contact-id'
      const replyData = {
        replyMessage: 'Test reply',
      }
      const adminId = 'admin-id'

      const existingContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'Original message',
        status: 'new',
      }

      const updatedContact = {
        ...existingContact,
        status: 'replied',
        repliedAt: new Date(),
        repliedBy: adminId,
      }

      mockPrisma.contact.findUnique.mockResolvedValue(existingContact)
      mockPrisma.contact.update.mockResolvedValue(updatedContact)
      mockPrisma.user.findUnique.mockResolvedValue({ name: 'Admin', email: 'admin@example.com' })
      mockEmailService.EmailService.prototype.sendEmail.mockRejectedValue(new Error('Email failed'))

      // Should not throw error even if email fails
      const result = await contactService.replyToContact(contactId, replyData, adminId)

      expect(result).toEqual(updatedContact)
    })
  })

  describe('getAllContacts', () => {
    it('should return all contacts with pagination', async () => {
      const mockContacts = [
        {
          id: 'contact-1',
          name: 'John Doe',
          email: 'john@example.com',
          subject: 'Test 1',
          status: 'new',
        },
        {
          id: 'contact-2',
          name: 'Jane Smith',
          email: 'jane@example.com',
          subject: 'Test 2',
          status: 'read',
        },
      ]

      mockPrisma.contact.findMany.mockResolvedValue(mockContacts)
      mockPrisma.contact.count.mockResolvedValue(2)

      const result = await contactService.getAllContacts({
        page: 1,
        limit: 10,
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })

      expect(result.data).toEqual(mockContacts)
      expect(result.pagination.total).toBe(2)
    })

    it('should filter by status', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])
      mockPrisma.contact.count.mockResolvedValue(0)

      await contactService.getAllContacts({
        status: 'new',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [{ status: 'new' }],
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })

    it('should filter by priority', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])
      mockPrisma.contact.count.mockResolvedValue(0)

      await contactService.getAllContacts({
        priority: 'urgent',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [{ priority: 'urgent' }],
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })

    it('should search across multiple fields', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])
      mockPrisma.contact.count.mockResolvedValue(0)

      await contactService.getAllContacts({
        search: 'john',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              OR: [
                { name: { contains: 'john', mode: 'insensitive' } },
                { email: { contains: 'john', mode: 'insensitive' } },
                { subject: { contains: 'john', mode: 'insensitive' } },
                { message: { contains: 'john', mode: 'insensitive' } },
              ],
            },
          ],
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })

    it('should filter by date range', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])
      mockPrisma.contact.count.mockResolvedValue(0)

      await contactService.getAllContacts({
        dateFrom: '2024-01-01',
        dateTo: '2024-01-31',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              createdAt: {
                gte: new Date('2024-01-01'),
                lte: new Date('2024-01-31'),
              },
            },
          ],
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })

    it('should handle multiple filters', async () => {
      mockPrisma.contact.findMany.mockResolvedValue([])
      mockPrisma.contact.count.mockResolvedValue(0)

      await contactService.getAllContacts({
        status: 'new',
        priority: 'urgent',
        category: 'support',
        search: 'test',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { status: 'new' },
            { priority: 'urgent' },
            { category: 'support' },
            {
              OR: [
                { name: { contains: 'test', mode: 'insensitive' } },
                { email: { contains: 'test', mode: 'insensitive' } },
                { subject: { contains: 'test', mode: 'insensitive' } },
                { message: { contains: 'test', mode: 'insensitive' } },
              ],
            },
          ],
        },
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      })
    })
  })

  describe('getContactById', () => {
    it('should return contact by ID successfully', async () => {
      const contactId = 'contact-id'
      const mockContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'Test message',
        status: 'new',
      }

      mockPrisma.contact.findUnique.mockResolvedValue(mockContact)

      const result = await contactService.getContactById(contactId)

      expect(mockPrisma.contact.findUnique).toHaveBeenCalledWith({
        where: { id: contactId },
      })
      expect(result).toEqual(mockContact)
    })

    it('should throw error for non-existent contact', async () => {
      const contactId = 'non-existent-id'

      mockPrisma.contact.findUnique.mockResolvedValue(null)

      await expect(contactService.getContactById(contactId)).rejects.toThrow('contact.not_found')
    })
  })

  describe('updateContact', () => {
    it('should update contact successfully', async () => {
      const contactId = 'contact-id'
      const updateData = {
        status: 'read',
        priority: 'high',
        adminNotes: 'Customer needs immediate attention',
      }
      const adminId = 'admin-id'

      const existingContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'new',
        priority: 'normal',
      }

      const updatedContact = {
        ...existingContact,
        ...updateData,
      }

      mockPrisma.contact.findUnique.mockResolvedValue(existingContact)
      mockPrisma.contact.update.mockResolvedValue(updatedContact)

      const result = await contactService.updateContact(
        contactId,
        updateData,
        adminId,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockPrisma.contact.update).toHaveBeenCalledWith({
        where: { id: contactId },
        data: updateData,
      })

      expect(result).toEqual(updatedContact)
    })

    it('should throw error for non-existent contact', async () => {
      const contactId = 'non-existent-id'
      const updateData = { status: 'read' }
      const adminId = 'admin-id'

      mockPrisma.contact.findUnique.mockResolvedValue(null)

      await expect(
        contactService.updateContact(contactId, updateData, adminId)
      ).rejects.toThrow('contact.not_found')
    })
  })

  describe('getStatistics', () => {
    it('should return contact statistics', async () => {
      const mockCategoryStats = [
        { category: 'general', _count: { category: 10 } },
        { category: 'support', _count: { category: 5 } },
        { category: 'sales', _count: { category: 3 } },
      ]

      const mockPriorityStats = [
        { priority: 'low', _count: { priority: 5 } },
        { priority: 'normal', _count: { priority: 10 } },
        { priority: 'high', _count: { priority: 3 } },
      ]

      mockPrisma.contact.count
        .mockResolvedValueOnce(18) // totalContacts
        .mockResolvedValueOnce(5) // newContacts
        .mockResolvedValueOnce(3) // readContacts
        .mockResolvedValueOnce(8) // repliedContacts
        .mockResolvedValueOnce(2) // closedContacts
        .mockResolvedValueOnce(15) // contactsThisMonth
        .mockResolvedValueOnce(5) // contactsThisWeek

      mockPrisma.contact.groupBy
        .mockResolvedValueOnce(mockCategoryStats)
        .mockResolvedValueOnce(mockPriorityStats)

      const result = await contactService.getStatistics()

      expect(result).toEqual({
        totalContacts: 18,
        newContacts: 5,
        readContacts: 3,
        repliedContacts: 8,
        closedContacts: 2,
        contactsThisMonth: 15,
        contactsThisWeek: 5,
        contactsByCategory: {
          general: 10,
          support: 5,
          sales: 3,
        },
        contactsByPriority: {
          low: 5,
          normal: 10,
          high: 3,
        },
      })
    })
  })

  describe('exportContacts', () => {
    it('should export contacts with filters', async () => {
      const mockContacts = [
        {
          id: 'contact-1',
          name: 'John Doe',
          email: 'john@example.com',
          subject: 'Test 1',
          status: 'new',
        },
        {
          id: 'contact-2',
          name: 'Jane Smith',
          email: 'jane@example.com',
          subject: 'Test 2',
          status: 'read',
        },
      ]

      mockPrisma.contact.findMany.mockResolvedValue(mockContacts)

      const result = await contactService.exportContacts({
        status: 'new',
        priority: 'urgent',
      })

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {
          AND: [
            { status: 'new' },
            { priority: 'urgent' },
          ],
        },
        orderBy: { createdAt: 'desc' },
      })

      expect(result).toEqual(mockContacts)
    })

    it('should export all contacts when no filters provided', async () => {
      const mockContacts = [
        {
          id: 'contact-1',
          name: 'John Doe',
          email: 'john@example.com',
          subject: 'Test 1',
        },
      ]

      mockPrisma.contact.findMany.mockResolvedValue(mockContacts)

      const result = await contactService.exportContacts()

      expect(mockPrisma.contact.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
      })

      expect(result).toEqual(mockContacts)
    })
  })

  describe('markAsRead', () => {
    it('should mark contact as read', async () => {
      const contactId = 'contact-id'
      const adminId = 'admin-id'

      const existingContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'new',
      }

      const updatedContact = {
        ...existingContact,
        status: 'read',
      }

      mockPrisma.contact.findUnique.mockResolvedValue(existingContact)
      mockPrisma.contact.update.mockResolvedValue(updatedContact)

      const result = await contactService.markAsRead(
        contactId,
        adminId,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockPrisma.contact.update).toHaveBeenCalledWith({
        where: { id: contactId },
        data: { status: 'read' },
      })

      expect(result).toEqual(updatedContact)
    })
  })

  describe('closeContact', () => {
    it('should close contact', async () => {
      const contactId = 'contact-id'
      const adminId = 'admin-id'

      const existingContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'replied',
      }

      const updatedContact = {
        ...existingContact,
        status: 'closed',
      }

      mockPrisma.contact.findUnique.mockResolvedValue(existingContact)
      mockPrisma.contact.update.mockResolvedValue(updatedContact)

      const result = await contactService.closeContact(
        contactId,
        adminId,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockPrisma.contact.update).toHaveBeenCalledWith({
        where: { id: contactId },
        data: { status: 'closed' },
      })

      expect(result).toEqual(updatedContact)
    })
  })
}) 