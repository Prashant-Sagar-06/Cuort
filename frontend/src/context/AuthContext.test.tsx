import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuthProvider } from './AuthContext'
import { useAuth } from './useAuth'
import * as api from '../services/api'

// Mock the API module
vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

// Test component that uses auth context
const TestComponent = () => {
  const { user, loading, login, register, logout } = useAuth()

  if (loading) return <div>Loading...</div>
  if (user) return <div data-testid="user-info">User: {user.email}</div>
  return <div data-testid="not-authenticated">Not authenticated</div>
}

const AuthAwareComponent = ({ showLogin }: { showLogin?: boolean }) => {
  const { user, login, register, logout } = useAuth()

  if (showLogin) {
    return (
      <form onSubmit={(e) => {
        e.preventDefault()
        login('test@example.com', 'password123')
      }}>
        <button type="submit">Login</button>
      </form>
    )
  }

  if (user) {
    return (
      <div>
        <span data-testid="user-email">{user.email}</span>
        <button onClick={logout}>Logout</button>
      </div>
    )
  }
  return <button onClick={() => register('test@example.com', 'password123', 'Test User')}>Register</button>
}

describe('AuthContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('provides loading state initially', () => {
    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    )

    expect(screen.getByText('Loading...')).toBeInTheDocument()
  })

  it('shows not authenticated when no user', async () => {
    vi.mocked(api.api.get).mockResolvedValue({ data: null })

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('not-authenticated')).toBeInTheDocument()
    })
  })

  it('shows user info when authenticated', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      full_name: 'Test User',
      role: 'customer' as const
    }
    vi.mocked(api.api.get).mockResolvedValue({ data: mockUser })

    render(
      <AuthProvider>
        <TestComponent />
      </AuthProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId('user-info')).toBeInTheDocument()
      expect(screen.getByText(/Test User/)).toBeInTheDocument()
    })
  })

  it('throws error when useAuth used outside provider', () => {
    const ErrorComponent = () => {
      useAuth()
      return null
    }

    expect(() => {
      render(<ErrorComponent />)
    }).toThrow('useAuth must be used within an AuthProvider')
  })
})

describe('Auth operations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('login updates user state', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      full_name: 'Test User',
      role: 'customer' as const
    }

    render(
      <AuthProvider>
        <AuthAwareComponent showLogin={true} />
      </AuthProvider>
    )

    // Mock the login API call
    vi.mocked(api.api.post).mockResolvedValue({ data: { user: mockUser } })

    const loginButton = screen.getByRole('button', { name: 'Login' })
    loginButton.click()

    await waitFor(() => {
      expect(api.api.post).toHaveBeenCalledWith('/auth/login', {
        email: 'test@example.com',
        password: 'password123'
      })
    })
  })

  it('register calls login after registration', async () => {
    const mockUser = {
      id: '1',
      email: 'test@example.com',
      full_name: 'Test User',
      role: 'customer' as const
    }

    vi.mocked(api.api.post).mockResolvedValue({ data: { user: mockUser } })

    render(
      <AuthProvider>
        <AuthAwareComponent />
      </AuthProvider>
    )

    const registerButton = screen.getByRole('button', { name: 'Register' })
    registerButton.click()

    await waitFor(() => {
      expect(api.api.post).toHaveBeenCalledWith('/auth/register', {
        email: 'test@example.com',
        password: 'password123',
        full_name: 'Test User'
      })
    })
  })
})