import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { 
  Inbox, 
  BookOpen, 
  BarChart3, 
  LogOut, 
  Shield,
  Headphones,
  User as UserIcon,
  Sparkles,
  Menu,
  X,
  Users
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

interface SidebarProps {
  activeCount?: number
  approvalCount?: number
}

export const Sidebar: React.FC<SidebarProps> = ({ activeCount = 0, approvalCount = 0 }) => {
  const { user, logout } = useAuth()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  if (!user) return null

  const handleLogout = async () => {
    setLogoutError(false)
    try {
      await logout()
    } catch {
      setLogoutError(true)
    }
  }

  const isCustomer = user.role === 'customer'
  const isAgent = user.role === 'support_agent'
  const isAdmin = user.role === 'admin'

  const navItems = []

  if (isCustomer) {
    navItems.push({
      label: 'My Inquiries',
      path: '/customer',
      icon: Inbox,
      badge: activeCount > 0 ? activeCount : null
    })
  }

  if (isAgent || isAdmin) {
    navItems.push({
      label: 'Triage Queue',
      path: '/support',
      icon: Inbox,
      badge: approvalCount > 0 ? `${approvalCount} review` : activeCount > 0 ? activeCount : null,
      isApproval: approvalCount > 0
    })
    navItems.push({
      label: 'Knowledge Base',
      path: '/admin',
      icon: BookOpen,
      badge: null
    })
  }

  if (isAdmin) {
    navItems.push({
      label: 'Team & Staff',
      path: '/admin/team',
      icon: Users,
      badge: null
    })
    navItems.push({
      label: 'Platform Analytics',
      path: '/admin/analytics',
      icon: BarChart3,
      badge: null
    })
  }

  const getRoleIcon = () => {
    if (isAdmin) return <Shield className="w-3.5 h-3.5 text-amber-400" />
    if (isAgent) return <Headphones className="w-3.5 h-3.5 text-blue-400" />
    return <UserIcon className="w-3.5 h-3.5 text-zinc-400" />
  }

  return (
    <>
      <header className="relative z-30 flex h-14 shrink-0 items-center justify-between border-b border-zinc-800/80 bg-[#090a0c] px-4 font-sans md:hidden">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/cuort.png" alt="" className="h-7 w-7 object-contain" />
          <span className="text-xs font-semibold tracking-tight text-zinc-100">Cuort Desk</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={mobileMenuOpen ? 'Close workspace navigation' : 'Open workspace navigation'}
          aria-expanded={mobileMenuOpen}
          className="rounded-md border border-zinc-700 p-2 text-zinc-300 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
        {mobileMenuOpen && (
          <nav className="absolute left-0 right-0 top-full border-b border-zinc-800 bg-[#090a0c] p-3 shadow-card" aria-label="Workspace navigation">
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.path
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between rounded-md px-3 py-2.5 text-sm ${
                      active ? 'bg-zinc-800 text-zinc-100' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.badge && <span className="text-xs text-zinc-400">{item.badge}</span>}
                  </Link>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3">
              <div className="flex min-w-0 items-center gap-2">
                {getRoleIcon()}
                <span className="truncate text-xs text-zinc-300">{user.full_name}</span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
            {logoutError && <p role="alert" className="mt-2 text-xs text-rose-300">Could not log out. Please try again.</p>}
          </nav>
        )}
      </header>

    <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-zinc-800/80 bg-[#090a0c] font-sans select-none md:flex md:h-screen">
      {/* Brand & Workspace Header */}
      <div>
        <div className="h-14 px-4 border-b border-zinc-800/80 flex items-center justify-between bg-[#08090a]">
          <div className="flex items-center gap-2.5">
            <img src="/cuort.png" alt="Cuort" className="w-7 h-7 object-contain" />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold tracking-tight text-zinc-100">Cuort Desk</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" title="System Operational" />
              </div>
              <span className="text-[10px] text-zinc-500 font-mono tracking-tight">Enterprise Orchestrator</span>
            </div>
          </div>
          <div className="px-1.5 py-0.5 rounded border border-zinc-800 bg-zinc-900/60 text-[9px] font-mono text-zinc-400">
            v1.4
          </div>
        </div>

        {/* Navigation list */}
        <div className="p-3 space-y-4">
          <div>
            <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Workspace
            </div>
            <div className="space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = location.pathname === item.path
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-all ${
                      active
                        ? 'bg-zinc-800/90 text-zinc-100 border border-zinc-700/80 shadow-subtle'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 transition-colors ${active ? 'text-zinc-100' : 'text-zinc-500 group-hover:text-zinc-300'}`} />
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium ${
                        item.isApproval
                          ? 'bg-amber-950/60 text-amber-300 border border-amber-900/50'
                          : 'bg-zinc-800 text-zinc-400 border border-zinc-700/60'
                      }`}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>

          {/* Quick Architecture Info Widget */}
          <div className="px-2.5 py-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/40 text-[11px] space-y-1.5">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="flex items-center gap-1.5 font-medium text-zinc-300">
                <Sparkles className="w-3 h-3 text-amber-400" />
                <span>Multi-Agent Stack</span>
              </span>
              <span className="text-[9px] font-mono text-emerald-400">5 Active</span>
            </div>
            <div className="text-[10px] text-zinc-500 font-mono leading-tight">
              LangGraph • pgvector • Groq
            </div>
          </div>
        </div>
      </div>

      {/* User profile & session footer */}
      <div className="p-3 border-t border-zinc-800/80 bg-zinc-950/60">
        <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-zinc-900/40 border border-zinc-800/50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-semibold text-zinc-200 shrink-0">
              {getRoleIcon()}
            </div>
            <div className="min-w-0 flex flex-col">
              <span className="text-xs font-medium text-zinc-200 truncate">{user.full_name}</span>
              <span className="text-[10px] text-zinc-500 capitalize font-mono tracking-tight">
                {user.role.replace('_', ' ')}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Log out of session"
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
        {logoutError && <p role="alert" className="mt-2 px-2 text-xs text-rose-300">Could not log out. Please try again.</p>}
      </div>
    </aside>
    </>
  )
}
