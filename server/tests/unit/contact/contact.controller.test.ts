// Mock dependencies
jest.mock('@config/i18n-compat', () => ({
  __: jest.fn((key: string) => key),
}))

jest.mock('../../../src/modules/contact/contact.service', () => ({
  ContactService: jest.fn().mockImplementation(() => ({
    submitContact: jest.fn(),
    getAllContacts: jest.fn(),
    getContactById: jest.fn(),
    updateContact: jest.fn(),
    replyToContact: jest.fn(),
    getStatistics: jest.fn(),
    exportContacts: jest.fn(),
    markAsRead: jest.fn(),
    closeContact: jest.fn(),
  })),
}))

jest.mock('@core/response.util', () => ({
  successResponse: jest.fn(),
  errorResponse: jest.fn(),
  paginatedResponse: jest.fn(),
}))

import { errorResponse, paginatedResponse, successResponse } from '../../../src/core/response.util'
import { ContactController } from '../../../src/modules/contact/contact.controller'
import { ContactService } from '../../../src/modules/contact/contact.service'

// Get mocked instances
const mockContactService = ContactService as jest.MockedClass<typeof ContactService>
const mockSuccessResponse = successResponse as jest.MockedFunction<typeof successResponse>
const mockErrorResponse = errorResponse as jest.MockedFunction<typeof errorResponse>
const mockPaginatedResponse = paginatedResponse as jest.MockedFunction<typeof paginatedResponse>

describe('Contact Controller', () => {
  let contactController: ContactController
  let mockRequest: any
  let mockResponse: any
  let mockNext: any

  beforeEach(() => {
    contactController = new ContactController()
    jest.clearAllMocks()

    // Setup mock request and response
    mockRequest = {
      body: {},
      params: {},
      query: {},
      ip: '192.168.1.1',
      headers: {
        'user-agent': 'Mozilla/5.0...',
      },
      user: {
        id: 'admin-id',
        name: 'Admin User',
      },
    }

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    }

    mockNext = jest.fn()
  })

  describe('submitContact', () => {
    it('should submit contact form successfully', async () => {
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
        status: 'new',
        priority: 'normal',
        createdAt: new Date(),
      }

      mockRequest.body = contactData

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.submitContact as jest.Mock).mockResolvedValue(mockContact)

      await contactController.submitContact(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.submitContact).toHaveBeenCalledWith(
        contactData,
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.submit_success',
        mockContact,
        201,
      )
    })

    it('should handle validation errors', async () => {
      const invalidData = {
        name: '', // Invalid: empty name
        email: 'invalid-email', // Invalid: wrong email format
        subject: '', // Invalid: empty subject
        message: 'short', // Invalid: too short
      }

      mockRequest.body = invalidData

      // Mock the validation error by making the service throw
      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.submitContact as jest.Mock).mockRejectedValue(new Error('Validation failed'))

      await expect(
        contactController.submitContact(mockRequest, mockResponse, mockNext)
      ).rejects.toThrow('Validation failed')
    })
  })

  describe('getAllContacts', () => {
    it('should get all contacts with pagination', async () => {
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

      const mockResult = {
        data: mockContacts,
        pagination: {
          page: 1,
          limit: 10,
          total: 2,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      }

      mockRequest.query = {
        page: '1',
        limit: '10',
        status: 'new',
        priority: 'normal',
        category: 'general',
        search: 'test',
      }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.getAllContacts as jest.Mock).mockResolvedValue(mockResult)

      await contactController.getAllContacts(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.getAllContacts).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: undefined,
        sortOrder: undefined,
        status: 'new',
        priority: 'normal',
        category: 'general',
        search: 'test',
        dateFrom: undefined,
        dateTo: undefined,
      })

      expect(mockPaginatedResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.retrieve_all_success',
        mockResult,
      )
    })

    it('should handle empty query parameters', async () => {
      const mockResult = {
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPrevPage: false,
        },
      }

      mockRequest.query = {}

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.getAllContacts as jest.Mock).mockResolvedValue(mockResult)

      await contactController.getAllContacts(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.getAllContacts).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        sortBy: undefined,
        sortOrder: undefined,
        status: undefined,
        priority: undefined,
        category: undefined,
        search: undefined,
        dateFrom: undefined,
        dateTo: undefined,
      })
    })
  })

  describe('getContactById', () => {
    it('should get contact by ID successfully', async () => {
      const contactId = 'contact-id'
      const mockContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'Test message',
        status: 'new',
      }

      mockRequest.params = { id: contactId }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.getContactById as jest.Mock).mockResolvedValue(mockContact)

      await contactController.getContactById(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.getContactById).toHaveBeenCalledWith(contactId)
      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.retrieve_single_success',
        mockContact,
      )
    })

    it('should handle non-existent contact', async () => {
      const contactId = 'non-existent-id'

      mockRequest.params = { id: contactId }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.getContactById as jest.Mock).mockRejectedValue(new Error('Contact not found'))

      await expect(
        contactController.getContactById(mockRequest, mockResponse, mockNext)
      ).rejects.toThrow('Contact not found')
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

      const mockContact = {
        id: contactId,
        ...updateData,
        name: 'John Doe',
        email: 'john@example.com',
      }

      mockRequest.params = { id: contactId }
      mockRequest.body = updateData

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.updateContact as jest.Mock).mockResolvedValue(mockContact)

      await contactController.updateContact(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.updateContact).toHaveBeenCalledWith(
        contactId,
        updateData,
        'admin-id',
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.update_success',
        mockContact,
      )
    })

    it('should return error when user not authenticated', async () => {
      mockRequest.user = null
      mockRequest.params = { id: 'contact-id' }
      mockRequest.body = { status: 'read' }

      await contactController.updateContact(mockRequest, mockResponse, mockNext)

      expect(mockErrorResponse).toHaveBeenCalledWith(
        mockResponse,
        'User not authenticated',
        401,
      )
    })
  })

  describe('replyToContact', () => {
    it('should reply to contact successfully', async () => {
      const contactId = 'contact-id'
      const replyData = {
        replyMessage: 'Thank you for your message. Here is our response.',
        adminNotes: 'Standard support response sent',
      }

      const mockContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'replied',
        repliedAt: new Date(),
        repliedBy: 'admin-id',
      }

      mockRequest.params = { id: contactId }
      mockRequest.body = replyData

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.replyToContact as jest.Mock).mockResolvedValue(mockContact)

      await contactController.replyToContact(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.replyToContact).toHaveBeenCalledWith(
        contactId,
        replyData,
        'admin-id',
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.reply_success',
        mockContact,
      )
    })

    it('should return error when user not authenticated', async () => {
      mockRequest.user = null
      mockRequest.params = { id: 'contact-id' }
      mockRequest.body = { replyMessage: 'Test reply' }

      await contactController.replyToContact(mockRequest, mockResponse, mockNext)

      expect(mockErrorResponse).toHaveBeenCalledWith(
        mockResponse,
        'User not authenticated',
        401,
      )
    })
  })

  describe('getStatistics', () => {
    it('should get contact statistics successfully', async () => {
      const mockStats = {
        totalContacts: 100,
        newContacts: 20,
        readContacts: 30,
        repliedContacts: 40,
        closedContacts: 10,
        contactsThisMonth: 15,
        contactsThisWeek: 5,
        contactsByCategory: {
          general: 50,
          support: 30,
          sales: 20,
        },
        contactsByPriority: {
          low: 20,
          normal: 60,
          high: 20,
        },
      }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.getStatistics as jest.Mock).mockResolvedValue(mockStats)

      await contactController.getStatistics(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.getStatistics).toHaveBeenCalled()
      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.statistics_success',
        mockStats,
      )
    })
  })

  describe('exportContacts', () => {
    it('should export contacts successfully', async () => {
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

      mockRequest.query = {
        status: 'new',
        priority: 'urgent',
        category: 'support',
      }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.exportContacts as jest.Mock).mockResolvedValue(mockContacts)

      await contactController.exportContacts(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.exportContacts).toHaveBeenCalledWith({
        status: 'new',
        priority: 'urgent',
        category: 'support',
        search: undefined,
        dateFrom: undefined,
        dateTo: undefined,
      })

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.export_success',
        mockContacts,
      )
    })
  })

  describe('markAsRead', () => {
    it('should mark contact as read successfully', async () => {
      const contactId = 'contact-id'

      const mockContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'read',
      }

      mockRequest.params = { id: contactId }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.markAsRead as jest.Mock).mockResolvedValue(mockContact)

      await contactController.markAsRead(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.markAsRead).toHaveBeenCalledWith(
        contactId,
        'admin-id',
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.mark_read_success',
        mockContact,
      )
    })

    it('should return error when user not authenticated', async () => {
      mockRequest.user = null
      mockRequest.params = { id: 'contact-id' }

      await contactController.markAsRead(mockRequest, mockResponse, mockNext)

      expect(mockErrorResponse).toHaveBeenCalledWith(
        mockResponse,
        'User not authenticated',
        401,
      )
    })
  })

  describe('closeContact', () => {
    it('should close contact successfully', async () => {
      const contactId = 'contact-id'

      const mockContact = {
        id: contactId,
        name: 'John Doe',
        email: 'john@example.com',
        status: 'closed',
      }

      mockRequest.params = { id: contactId }

      const mockServiceInstance = mockContactService.mock.instances[0]
      ;(mockServiceInstance.closeContact as jest.Mock).mockResolvedValue(mockContact)

      await contactController.closeContact(mockRequest, mockResponse, mockNext)

      expect(mockServiceInstance.closeContact).toHaveBeenCalledWith(
        contactId,
        'admin-id',
        '192.168.1.1',
        'Mozilla/5.0...',
      )

      expect(mockSuccessResponse).toHaveBeenCalledWith(
        mockResponse,
        'contact.close_success',
        mockContact,
      )
    })

    it('should return error when user not authenticated', async () => {
      mockRequest.user = null
      mockRequest.params = { id: 'contact-id' }

      await contactController.closeContact(mockRequest, mockResponse, mockNext)

      expect(mockErrorResponse).toHaveBeenCalledWith(
        mockResponse,
        'User not authenticated',
        401,
      )
    })
  })
}) 