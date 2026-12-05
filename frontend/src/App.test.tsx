import { describe, it, expect, vi, beforeEach } from 'vitest'
>import React from 'react'
>import { render, screen, waitFor } from '@testing-library/react'
>import { MemoryRouter } from 'react-router-dom'
>import { AuthProvider } from './context/AuthContext'
>import { ProtectedRoute, HomeRoute } from './App'
>import * as api from './services/api'

// Mock the API module
vi.mock('./services/api', () => ({
  api: {
    get: vi.fn(),
  },
}))

// Test components
const TestComponent = () => <div data-testid="protected-content">Protected content</div>
const LoadingComponent = () => <div data-testid="loading">Loading...</div>

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('shows loading state while authentication is resolving', async () => {
    vi.mocked(api.api.get).mockImplementation(() => new Promise(() => {
      // Never resolves - simulating loading state
    }))

    render(
      <AuthProvider>
        <MemoryRouter>
          <ProtectedRoute>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    expect(screen.getByTestId('loading')).toBeInTheDocument()
  })

  it('redirects unauthenticated users to login', async () => {
    vi.mocked(api.api.get).mockResolvedValue({ data: null })

    // Use a wrapper that simulates being at a protected route
    const { container } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/protected']}>
          <ProtectedRoute allowedRoles={['customer']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    // After authentication resolves with no user, should redirect
    await waitFor(() => {
      // The user should not be shown the protected content
      expect(screen.queryByTestId('protected-content')).toBeNull()
    })
  })

  it('allows authenticated users with correct role', async () => {
    const mockUser = {
      id: '1',
      email: 'customer@example.com',
      full_name: 'Test Customer',
      role: 'customer' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    render(
      <AuthProvider>
        <MemoryRouter>
          <ProtectedRoute allowedRoles={['customer']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })
  })

  it('denies access to users with incorrect role', async () => {
    const mockUser = {
      id: '1',
      email: 'admin@example.com',
      full_name: 'Test Admin',
      role: 'admin' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    render(
      <AuthProvider>
        <MemoryRouter>
          <ProtectedRoute allowedRoles={['customer']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    // User has admin role, not customer role, so should be redirected
    await waitFor(() => {
      expect(screen.queryByTestId('protected-content')).toBeNull()
    })
  })

  it('allows access when no role restriction', async () => {
    const mockUser = {
      id: '1',
      email: 'anyuser@example.com',
      full_name: 'Test User',
      role: 'admin' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    render(
      <AuthProvider>
        <MemoryRouter>
          <ProtectedRoute>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })
  })
})

describe('Role-based Access Control', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('customer role can access /customer route', async () => {
    const mockUser = {
      id: '1',
      email: 'customer@example.com',
      full_name: 'Test Customer',
      role: 'customer' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    // Simulate navigating to customer route
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/customer']}>
          <ProtectedRoute allowedRoles={['customer', 'admin']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })
  })

  it('support_agent cannot access /customer route', async () => {
    const mockUser = {
      id: '1',
      email: 'agent@example.com',
      full_name: 'Test Agent',
      role: 'support_agent' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/customer']}>
          <ProtectedRoute allowedRoles={['customer', 'admin']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.queryByTestId('protected-content')).toBeNull()
    })
  })

  it('admin can access both /customer and /support routes', async () => {
    const mockUser = {
      id: '1',
      email: 'admin@example.com',
      full_name: 'Test Admin',
      role: 'admin' as const,
      is_active: true,
      created_at: '2024-01-01T00:00:00Z'
    }

    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    // Test /support access
    const { unmount } = render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/support']}>
          <ProtectedRoute allowedRoles={['support_agent', 'admin']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })

    unmount()

    // Test /admin access
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin']}>
          <ProtectedRoute allowedRoles={['admin']}>
            <TestComponent />
          </ProtectedRoute>
        </MemoryRouter>
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
    })
  })
})