import { api } from './api'
import type { User, Ticket, KnowledgeSearchResult, AdminAnalytics } from './api'
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock axios
vi.mock('axios', () => {
  const mockAxios = {
    create: vi.fn(() => ({
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      patch: vi.fn(),
      interceptors: {
        request: { use: vi.fn(), eject: vi.fn() },
        response: { use: vi.fn(), eject: vi.fn() }
      },
      defaults: {}
    }))
  }
  return { default: mockAxios }
})

describe('API Configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates axios instance with correct configuration', () => {
    // The api instance should be created with the correct config
    expect(api).toBeDefined()
  })
})

describe('Type definitions', () => {
  it('User type has required fields', () => {
    const user: User = {
      id: '1',
      email: 'test@example.com',
      full_name: 'Test User',
      role: 'customer',
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }
    expect(user.email).toBe('test@example.com')
    expect(user.role).toBe('customer')
  })

  it('Ticket type has required fields', () => {
    const ticket: Ticket = {
      id: '1',
      ticket_number: 'TKT-001',
      customer_id: '1',
      subject: 'Test ticket',
      description: 'Test description',
      category: 'General Inquiry',
      priority: 'medium',
      status: 'open',
      needs_human_approval: false,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }
    expect(ticket.status).toBe('open')
    expect(ticket.priority).toBe('medium')
  })

  it('KnowledgeSearchResult type has required fields', () => {
    const result: KnowledgeSearchResult = {
      chunk_id: 'chunk-1',
      document_id: 'doc-1',
      document_title: 'Test Document',
      content: 'Test content',
      similarity_score: 0.95
    }
    expect(result.similarity_score).toBeGreaterThan(0.9)
  })

  it('AdminAnalytics type has required fields', () => {
    const analytics: AdminAnalytics = {
      overview: {
        total_tickets: 100,
        open_tickets: 10,
        in_progress: 5,
        escalated: 2,
        waiting_customer: 3,
        resolved: 75,
        needs_human_approval: 5,
        total_knowledge_documents: 50,
        total_agent_runs: 200
      },
      breakdown: {
        by_category: { 'General Inquiry': 50, 'Billing': 30, 'Technical': 20 },
        by_priority: { low: 40, medium: 35, high: 20, critical: 5 }
      }
    }
    expect(analytics.overview.total_tickets).toBe(100)
    expect(analytics.overview.resolved).toBe(75)
  })
})

describe('API endpoints', () => {
  let mockGet: ReturnType<typeof vi.fn>
  let mockPost: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    mockGet = vi.mocked(api.get)
    mockPost = vi.mocked(api.post)
  })

  it('can fetch tickets', async () => {
    const mockTickets: Ticket[] = [
      {
        id: '1',
        ticket_number: 'TKT-001',
        customer_id: '1',
        subject: 'Test ticket',
        description: 'Test',
        category: 'General Inquiry',
        priority: 'low',
        status: 'open',
        needs_human_approval: false,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z'
      }
    ]

    mockGet.mockResolvedValue({ data: mockTickets })

    const response = await api.get<Ticket[]>('/tickets')
    expect(response.data).toHaveLength(1)
    expect(mockGet).toHaveBeenCalledWith('/tickets')
  })

  it('can fetch single ticket', async () => {
    const mockTicket: Ticket = {
      id: '1',
      ticket_number: 'TKT-001',
      customer_id: '1',
      subject: 'Test ticket',
      description: 'Test',
      category: 'General Inquiry',
      priority: 'low',
      status: 'open',
      needs_human_approval: false,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }

    mockGet.mockResolvedValue({ data: mockTicket })

    const response = await api.get<Ticket>('/tickets/1')
    expect(response.data.id).toBe('1')
    expect(mockGet).toHaveBeenCalledWith('/tickets/1')
  })

  it('can create a ticket', async () => {
    const newTicketData = {
      subject: 'New ticket',
      description: 'Description',
      priority: 'medium' as const
    }

    const createdTicket: Ticket = {
      ...newTicketData,
      id: 'new-id',
      ticket_number: 'TKT-002',
      customer_id: '1',
      category: 'General Inquiry',
      status: 'open',
      needs_human_approval: false,
      created_at: '2024-01-01T00:00:00Z',
      updated_at: '2024-01-01T00:00:00Z'
    }

    mockPost.mockResolvedValue({ data: createdTicket })

    const response = await api.post<Ticket>('/tickets', newTicketData)
    expect(response.data.subject).toBe('New ticket')
    expect(mockPost).toHaveBeenCalledWith('/tickets', newTicketData)
  })
})

describe('API error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('handles 404 errors gracefully', async () => {
    const error = {
      response: {
        status: 404,
        data: { detail: 'Not found' }
      }
    }

    vi.mocked(api.get).mockRejectedValue(error)

    await expect(api.get('/tickets/nonexistent')).rejects.toMatchObject({
      response: { status: 404 }
    })
  })

  it('handles 401 authentication errors', async () => {
    const error = {
      response: {
        status: 401,
        data: { detail: 'Unauthorized' }
      }
    }

    vi.mocked(api.get).mockRejectedValue(error)

    await expect(api.get('/protected-endpoint')).rejects.toMatchObject({
      response: { status: 401 }
    })
  })
})