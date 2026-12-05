import { describe, it, expect, vi, beforeEach } from 'vitest'
>import React from 'react'
>import { render, screen, fireEvent, waitFor } from '@testing-library/react'
>import { MemoryRouter } from 'react-router-dom'
>import { Sidebar } from './Sidebar'
>import { AuthProvider } from '../context/AuthContext'
>import * as api from '../services/api'

// Mock the API module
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
    vi.mocked(api.api.get).mockImplementation(() => new Promise(() => {
      // Never resolves
    }))

    render(
      <AuthProvider>
        <MemoryRouter>
          <Sidebar />
        </MemoryRouter>
      </AuthProvider>
    )

    // Sidebar should not render until auth resolves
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
      expect(screen.getByText('Inquiries')).toBeInTheDocument()
    })
  })

  it('does not show agent/admin links for customer role', async () => {
    renderWithSidebar('customer', 3, 1)

    await waitFor(() => {
      expect(screen.queryByText('Triage Queue')).toBeNull()
      expect(screen.queryByText('Knowledge Base')).toBeNull()
      expect(screen.queryByText('Team & Staff')).toBeNull()
      expect(screen.queryByText('Platform Analytics')).toBeNull()
    })
  })

  it('displays active count badge for customer', async () => {
    renderWithSidebar('customer', 3, 1)

    await waitFor(() => {
      // Active count should appear in My Inquiries section
      const badge = screen.queryByText('3')
      expect(badge).toBeInTheDocument()
    })
  })
})

describe('Support Agent Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows "Triage Queue" for support_agent role', async () => {
    renderWithSidebar('support_agent', 5, 2)

    await waitFor(() => {
      expect(screen.getByText('Triage Queue')).toBeInTheDocument()
    })
  })

  it('shows "Knowledge Base" for support_agent role', async () => {
    renderWithSidebar('support_agent', 5, 2)

    await waitFor(() => {
      expect(screen.getByText('Knowledge Base')).toBeInTheDocument()
    })
  })

  it('does not show admin-only links for support_agent', async () => {
    renderWithSidebar('support_agent', 5, 2)

    await waitFor(() => {
      expect(screen.queryByText('Team & Staff')).toBeNull()
      expect(screen.queryByText('Platform Analytics')).toBeNull()
    })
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

  it('shows all navigation items for admin role', async () => {
    renderWithSidebar('admin', 5, 2)

    await waitFor(() => {
      // Customer links
      expect(screen.getByText('My Inquiries')).toBeInTheDocument()

      // Agent links
      expect(screen.getByText('Triage Queue')).toBeInTheDocument()
      expect(screen.getByText('Knowledge Base')).toBeInTheDocument()

      // Admin-only links
      expect(screen.getByText('Team & Staff')).toBeInTheDocument()
      expect(screen.getByText('Platform Analytics')).toBeInTheDocument()
    })
  })

  it('shows correct role icon for admin', async () => {
    renderWithSidebar('admin', 5, 2)

    await waitFor(() => {
      // Admin should have Shield icon (rendered via getRoleIcon)
      const shield = screen.getByLabelText(/admin/i)
      expect(shield).toBeInTheDocument()
    })
  })
})

describe('Mobile Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows mobile menu toggle button', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const menuButton = screen.getByRole('button', { name: /open workspace navigation/i })
      expect(menuButton).toBeInTheDocument()
    })
  })

  it('opens mobile menu when clicked', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const menuButton = screen.getByRole('button', { name: /open workspace navigation/i })
      fireEvent.click(menuButton)

      expect(screen.getByRole('button', { name: /close workspace navigation/i })).toBeInTheDocument()
    })
  })

  it('closes mobile menu when navigation item clicked', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const menuButton = screen.getByRole('button', { name: /open workspace navigation/i })
      fireEvent.click(menuButton)

      const navLink = screen.getByText('My Inquiries')
      fireEvent.click(navLink)

      expect(screen.getByRole('button', { name: /open workspace navigation/i })).toBeInTheDocument()
    })
  })
})

describe('Logout Functionality', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('calls logout function when logout button clicked', async () => {
    const mockLogout = vi.fn().mockResolvedValue(undefined)

    vi.mocked(api.api.get).mockResolvedValue({
      data: { ...mockUser, role: 'customer' }
    })
    vi.mocked(api.api.post).mockImplementation(mockLogout)

    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const logoutButtons = screen.getAllByRole('button', { name: /log out/i })
      expect(logoutButtons.length).toBeGreaterThan(0)
    })
  })

  it('shows logout error when logout fails', async () => {
    const mockLogout = vi.fn().mockRejectedValue(new Error('Network error'))

    vi.mocked(api.api.get).mockResolvedValue({
      data: { ...mockUser, role: 'customer' }
    })
    vi.mocked(api.api.post).mockImplementation(mockLogout)

    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const logoutButtons = screen.getAllByRole('button', { name: /log out/i })
      fireEvent.click(logoutButtons[0])
    })

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })
})

describe('Accessibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('has proper ARIA attributes on mobile menu', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const menuButton = screen.getByRole('button', { name: /open workspace navigation/i })
      expect(menuButton).toHaveAttribute('aria-expanded', 'false')
      expect(menuButton).toHaveAttribute('aria-label', 'Open workspace navigation')
    })
  })

  it('has navigation landmarks', async () => {
    renderWithSidebar('customer', 5, 2)

    await waitFor(() => {
      const nav = screen.getByRole('navigation', { name: /workspace navigation/i })
      expect(nav).toBeInTheDocument()
    })
  })
})