import React, { useState, useEffect } from 'react'
import { api } from '../services/api'
import type { User } from '../services/api'
import { AuthContext } from './auth-context'

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    let ignore = false
    const fetchUser = async () => {
      try {
        localStorage.removeItem('cuort_token')
      } catch (error) {
        console.warn('Unable to clear the retired browser token.', error)
      }
      try {
        const res = await api.get<User>('/auth/me')
        if (!ignore) {
          setUser(res.data)
        }
      } catch {
        if (!ignore) {
          setUser(null)
        }
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }
    void fetchUser()
    return () => {
      ignore = true
    }
  }, [])

  const login = async (email: string, password: string) => {
    const res = await api.post<{ user: User }>('/auth/login', { email, password })
    setUser(res.data.user)
  }

  const register = async (email: string, password: string, full_name: string) => {
    await api.post('/auth/register', { email, password, full_name })
    await login(email, password)
  }

  const logout = async () => {
    await api.post('/auth/logout')
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
