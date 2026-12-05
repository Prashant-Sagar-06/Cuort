import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { useAuth } from './context/useAuth'
import { AuthPage } from './pages/AuthPage'
import { CustomerPortal } from './pages/customer/CustomerPortal'
import { SupportDashboard } from './pages/support/SupportDashboard'
import { AdminDashboard } from './pages/admin/AdminDashboard'
import { HomePage, NotFoundPage, TrustPage } from './pages/PublicPages'

export const HomeRoute: React.FC = () => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08090a] flex items-center justify-center text-xs text-zinc-500 font-mono">
        Authenticating Cuort session...
      </div>
    )
  }

  if (!user) return <HomePage />
  return <Navigate to={user.role === 'customer' ? '/customer' : '/support'} replace />
}

export const ProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles?: string[] }> = ({
  children,
  allowedRoles
}) => {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-[#08090a] flex items-center justify-center text-xs text-zinc-500 font-mono">
        Authenticating Cuort session...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/" element={<HomeRoute />} />
          <Route path="/privacy" element={<TrustPage page="privacy" />} />
          <Route path="/terms" element={<TrustPage page="terms" />} />
          <Route path="/cookies" element={<TrustPage page="cookies" />} />
          <Route path="/contact" element={<TrustPage page="contact" />} />

          {/* Customer Portal */}
          <Route
            path="/customer"
            element={
              <ProtectedRoute allowedRoles={['customer', 'admin']}>
                <CustomerPortal />
              </ProtectedRoute>
            }
          />

          {/* Support Agent Workbench */}
          <Route
            path="/support"
            element={
              <ProtectedRoute allowedRoles={['support_agent', 'admin']}>
                <SupportDashboard />
              </ProtectedRoute>
            }
          />

          {/* Admin Knowledge Base & Analytics */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'support_agent']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/team"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
