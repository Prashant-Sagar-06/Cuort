import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { AuthProvider } from '../context/AuthContext'
import * as api from '../services/api'

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

const mockUser = {
  id: '1',
  email: 'test@example.com',
  full_name: 'Test User',
  role: 'customer' as const,
  is_active: true,
  created_at: '2024-01-01T00:00:00Z'
}

const renderWithSidebar = (
  userRole: 'customer' | 'support_agent' | 'admin' = 'customer',
  activeCount = 5,
  approvalCount = 2
) => {
  const userWithRole = { ...mockUser, role: userRole }

  vi.mocked(api.api.get).mockResolvedValue({ data: userWithRole })

  return render(
    <AuthProvider>
      <MemoryRouter>
        <Sidebar activeCount={activeCount} approvalCount={approvalCount} />
      </MemoryRouter>
    </AuthProvider>
  )
}

describe('Sidebar Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows loading state when fetching user', async () => {
    vi.mocked(api.api.get).mockImplementation(() => new Promise(() => {}))

    render(
      <AuthProvider>
        <MemoryRouter>
          <Sidebar />
        </MemoryRouter>
      </AuthProvider>
    )

    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('returns null when no user authenticated', async () => {
    vi.mocked(api.api.get).mockResolvedValue({ data: null })

    const { container } = render(
      <AuthProvider>
        <MemoryRouter>
          <Sidebar activeCount={5} approvalCount={2} />
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(container.firstChild).toBeNull()
    })
  })
})

describe('Customer Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows "My Inquiries" link for customer role', async () => {
    renderWithSidebar('customer', 3, 1)

    await waitFor(() => {
      expect(screen.getByText('My Inquiries')).toBeInTheDocument()
    })
  })

  it('does not show agent/admin links for customer role', async () => {
    renderWithSidebar('customer', 3, 1)

    await waitFor(() => {
      expect(screen.getByText('My Inquiries')).toBeInTheDocument()
    })
    expect(screen.queryByText('Triage Queue')).toBeNull()
    expect(screen.queryByText('Knowledge Base')).toBeNull()
    expect(screen.queryByText('Team & Staff')).toBeNull()
    expect(screen.queryByText('Platform Analytics')).toBeNull()
  })

  it('displays active count badge for customer', async () => {
    renderWithSidebar('customer', 3, 1)

    await waitFor(() => {
      expect(screen.getByText('3')).toBeInTheDocument()
    })
  })
})

describe('Support Agent Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows "Triage Queue" and "Knowledge Base" for support_agent role', async () => {
    renderWithSidebar('support_agent', 5, 2)

    await waitFor(() => {
      expect(screen.getByText('Triage Queue')).toBeInTheDocument()
      expect(screen.getByText('Knowledge Base')).toBeInTheDocument()
    })
    expect(screen.queryByText('Team & Staff')).toBeNull()
    expect(screen.queryByText('Platform Analytics')).toBeNull()
  })

  it('shows approval count in badge for support_agent', async () => {
    renderWithSidebar('support_agent', 5, 2)

    await waitFor(() => {
      expect(screen.getByText('2 review')).toBeInTheDocument()
    })
  })
})

describe('Admin Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows staff and admin navigation items for admin role', async () => {
    renderWithSidebar('admin', 5, 2)

    await waitFor(() => {
      expect(screen.getByText('Triage Queue')).toBeInTheDocument()
      expect(screen.getByText('Knowledge Base')).toBeInTheDocument()
      expect(screen.getByText('Team & Staff')).toBeInTheDocument()
      expect(screen.getByText('Platform Analytics')).toBeInTheDocument()
    })
    expect(screen.getByText('admin')).toBeInTheDocument()
  })
})

describe('Mobile Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('opens and closes mobile menu when clicked', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /open workspace navigation/i })).toBeInTheDocument()
    })

    const menuButton = screen.getByRole('button', { name: /open workspace navigation/i })
    expect(menuButton).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(menuButton)

    expect(screen.getByRole('button', { name: /close workspace navigation/i })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: /workspace navigation/i })).toBeInTheDocument()

    const navLinks = screen.getAllByText('My Inquiries')
    fireEvent.click(navLinks[0])

    expect(screen.getByRole('button', { name: /open workspace navigation/i })).toBeInTheDocument()
  })
})

describe('Logout Functionality', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('calls logout endpoint when logout button clicked', async () => {
    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })
    vi.mocked(api.api.post).mockResolvedValue({ data: undefined })

    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      expect(screen.getByTitle('Log out of session')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTitle('Log out of session'))

    await waitFor(() => {
      expect(api.api.post).toHaveBeenCalledWith('/auth/logout')
    })
  })

  it('shows logout error when logout fails', async () => {
    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })
    vi.mocked(api.api.post).mockRejectedValue(new Error('Network error'))

    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      expect(screen.getByTitle('Log out of session')).toBeInTheDocument()
    })

    fireEvent.click(screen.getByTitle('Log out of session'))

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Could not log out/i)
    })
  })
})
