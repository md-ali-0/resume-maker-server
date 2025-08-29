import {
    contactIdSchema,
    contactQuerySchema,
    createContactSchema,
    replyContactSchema,
    updateContactSchema,
} from '../../../src/modules/contact/contact.validation'

describe('Contact Validation Schemas', () => {
  describe('createContactSchema', () => {
    it('should validate valid contact data', () => {
      const validData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        phone: '+1234567890',
        company: 'Test Company',
        category: 'general',
        source: 'website',
      }

      const result = createContactSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validData)
      }
    })

    it('should validate minimal required data', () => {
      const minimalData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(minimalData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          ...minimalData,
          category: 'general', // Default value
        })
      }
    })

    it('should reject empty name', () => {
      const invalidData = {
        name: '',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.name_required')
      }
    })

    it('should reject name longer than 100 characters', () => {
      const invalidData = {
        name: 'A'.repeat(101),
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.name_max_length')
      }
    })

    it('should reject invalid email format', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'invalid-email',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.email_invalid_format')
      }
    })

    it('should reject empty email', () => {
      const invalidData = {
        name: 'John Doe',
        email: '',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.email_required')
      }
    })

    it('should reject empty subject', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: '',
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.subject_required')
      }
    })

    it('should reject subject longer than 200 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'A'.repeat(201),
        message: 'This is a test message with more than 10 characters',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.subject_max_length')
      }
    })

    it('should reject message shorter than 10 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'Short',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.message_min_length')
      }
    })

    it('should reject message longer than 2000 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'A'.repeat(2001),
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.message_max_length')
      }
    })

    it('should reject phone longer than 20 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        phone: 'A'.repeat(21),
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.phone_max_length')
      }
    })

    it('should reject company longer than 100 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        company: 'A'.repeat(101),
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.company_max_length')
      }
    })

    it('should reject invalid category', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        category: 'invalid-category',
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should accept valid categories', () => {
      const validCategories = ['general', 'support', 'sales', 'feedback', 'bug', 'feature']

      validCategories.forEach(category => {
        const validData = {
          name: 'John Doe',
          email: 'john@example.com',
          subject: 'Test Subject',
          message: 'This is a test message with more than 10 characters',
          category,
        }

        const result = createContactSchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })

    it('should reject source longer than 100 characters', () => {
      const invalidData = {
        name: 'John Doe',
        email: 'john@example.com',
        subject: 'Test Subject',
        message: 'This is a test message with more than 10 characters',
        source: 'A'.repeat(101),
      }

      const result = createContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.source_max_length')
      }
    })
  })

  describe('updateContactSchema', () => {
    it('should validate valid update data', () => {
      const validData = {
        status: 'read',
        priority: 'high',
        adminNotes: 'Customer needs immediate attention',
      }

      const result = updateContactSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validData)
      }
    })

    it('should validate partial update data', () => {
      const partialData = {
        status: 'read',
      }

      const result = updateContactSchema.safeParse(partialData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(partialData)
      }
    })

    it('should reject invalid status', () => {
      const invalidData = {
        status: 'invalid-status',
      }

      const result = updateContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should reject invalid priority', () => {
      const invalidData = {
        priority: 'invalid-priority',
      }

      const result = updateContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should reject admin notes longer than 1000 characters', () => {
      const invalidData = {
        adminNotes: 'A'.repeat(1001),
      }

      const result = updateContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.admin_notes_max_length')
      }
    })

    it('should accept valid statuses', () => {
      const validStatuses = ['new', 'read', 'replied', 'closed']

      validStatuses.forEach(status => {
        const validData = { status }
        const result = updateContactSchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })

    it('should accept valid priorities', () => {
      const validPriorities = ['low', 'normal', 'high', 'urgent']

      validPriorities.forEach(priority => {
        const validData = { priority }
        const result = updateContactSchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })
  })

  describe('replyContactSchema', () => {
    it('should validate valid reply data', () => {
      const validData = {
        replyMessage: 'Thank you for your message. Here is our response.',
        adminNotes: 'Standard support response sent',
      }

      const result = replyContactSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validData)
      }
    })

    it('should validate reply with only required fields', () => {
      const minimalData = {
        replyMessage: 'Thank you for your message.',
      }

      const result = replyContactSchema.safeParse(minimalData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(minimalData)
      }
    })

    it('should reject empty reply message', () => {
      const invalidData = {
        replyMessage: '',
      }

      const result = replyContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.reply_message_required')
      }
    })

    it('should reject reply message longer than 2000 characters', () => {
      const invalidData = {
        replyMessage: 'A'.repeat(2001),
      }

      const result = replyContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.reply_message_max_length')
      }
    })

    it('should reject admin notes longer than 1000 characters', () => {
      const invalidData = {
        replyMessage: 'Test reply',
        adminNotes: 'A'.repeat(1001),
      }

      const result = replyContactSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.admin_notes_max_length')
      }
    })
  })

  describe('contactIdSchema', () => {
    it('should validate valid UUID', () => {
      const validData = {
        id: '123e4567-e89b-12d3-a456-426614174000',
      }

      const result = contactIdSchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual(validData)
      }
    })

    it('should reject invalid UUID format', () => {
      const invalidData = {
        id: 'invalid-uuid',
      }

      const result = contactIdSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.contact_id_invalid_format')
      }
    })

    it('should reject empty ID', () => {
      const invalidData = {
        id: '',
      }

      const result = contactIdSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('validation.contact_id_invalid_format')
      }
    })
  })

  describe('contactQuerySchema', () => {
    it('should validate valid query parameters', () => {
      const validData = {
        page: '1',
        limit: '10',
        sortBy: 'createdAt',
        sortOrder: 'desc',
        status: 'new',
        priority: 'urgent',
        category: 'support',
        search: 'test',
        dateFrom: '2024-01-01',
        dateTo: '2024-01-31',
      }

      const result = contactQuerySchema.safeParse(validData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          page: 1,
          limit: 10,
          sortBy: 'createdAt',
          sortOrder: 'desc',
          status: 'new',
          priority: 'urgent',
          category: 'support',
          search: 'test',
          dateFrom: '2024-01-01',
          dateTo: '2024-01-31',
        })
      }
    })

    it('should validate empty query parameters', () => {
      const emptyData = {}

      const result = contactQuerySchema.safeParse(emptyData)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({})
      }
    })

    it('should reject invalid page number', () => {
      const invalidData = {
        page: '0',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Number must be greater than or equal to 1')
      }
    })

    it('should reject invalid limit number', () => {
      const invalidData = {
        limit: '101',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Number must be less than or equal to 100')
      }
    })

    it('should reject invalid sort order', () => {
      const invalidData = {
        sortOrder: 'invalid',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should reject invalid status', () => {
      const invalidData = {
        status: 'invalid-status',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should reject invalid priority', () => {
      const invalidData = {
        priority: 'invalid-priority',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should reject invalid category', () => {
      const invalidData = {
        category: 'invalid-category',
      }

      const result = contactQuerySchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('Invalid enum value')
      }
    })

    it('should accept valid statuses', () => {
      const validStatuses = ['new', 'read', 'replied', 'closed']

      validStatuses.forEach(status => {
        const validData = { status }
        const result = contactQuerySchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })

    it('should accept valid priorities', () => {
      const validPriorities = ['low', 'normal', 'high', 'urgent']

      validPriorities.forEach(priority => {
        const validData = { priority }
        const result = contactQuerySchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })

    it('should accept valid categories', () => {
      const validCategories = ['general', 'support', 'sales', 'feedback', 'bug', 'feature']

      validCategories.forEach(category => {
        const validData = { category }
        const result = contactQuerySchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })

    it('should accept valid sort orders', () => {
      const validSortOrders = ['asc', 'desc']

      validSortOrders.forEach(sortOrder => {
        const validData = { sortOrder }
        const result = contactQuerySchema.safeParse(validData)
        expect(result.success).toBe(true)
      })
    })
  })
}) 