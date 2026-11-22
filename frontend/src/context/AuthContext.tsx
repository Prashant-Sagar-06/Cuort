import React, { createContext, useContext, useState, useEffect } from 'react'
import { api } from '../services/api'
import type { User, UserRole } from '../services/api'

interface AuthContextType {
  user: User | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, full_name: string, role: UserRole) => Promise<void>
  logout: () => void
  quickDemoLogin: (role: UserRole) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('cuort_token'))
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    const fetchUser = async () => {
      const savedToken = localStorage.getItem('cuort_token')
      if (savedToken) {
        try {
          const res = await api.get<User>('/auth/me')
          setUser(res.data)
        } catch {
          localStorage.removeItem('cuort_token')
          setToken(null)
          setUser(null)
        }
      }
      setLoading(false)
    }
    fetchUser()
  }, [])

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password })
    const { access_token, user: loggedUser } = res.data
    localStorage.setItem('cuort_token', access_token)
    setToken(access_token)
    setUser(loggedUser)
  }

  const register = async (email: string, password: string, full_name: string, role: UserRole) => {
    await api.post('/auth/register', { email, password, full_name, role })
    await login(email, password)
  }

  const logout = () => {
    localStorage.removeItem('cuort_token')
    setToken(null)
    setUser(null)
  }

  const quickDemoLogin = async (role: UserRole) => {
    const demoEmail = `${role}@cuort.demo`
    const demoPassword = 'Password123!'
    const demoName = role === 'admin' ? 'Alex Rivera (Admin)' : role === 'support_agent' ? 'Sarah Chen (Senior Support)' : 'David Miller (Customer)'

    try {
      await login(demoEmail, demoPassword)
    } catch {
      await register(demoEmail, demoPassword, demoName, role)
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, quickDemoLogin }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within an AuthProvider')
  return context
}
