import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { 
  Inbox, 
  BookOpen, 
  BarChart3, 
  LogOut, 
  Cpu,
  Shield,
  Headphones,
  User as UserIcon,
  Sparkles
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface SidebarProps {
  activeCount?: number
  approvalCount?: number
}

export const Sidebar: React.FC<SidebarProps> = ({ activeCount = 0, approvalCount = 0 }) => {
  const { user, logout } = useAuth()
  const location = useLocation()

  if (!user) return null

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
    <aside className="w-64 border-r border-zinc-800/80 bg-[#090a0c] flex flex-col justify-between shrink-0 h-screen select-none font-sans z-20">
      {/* Brand & Workspace Header */}
      <div>
        <div className="h-14 px-4 border-b border-zinc-800/80 flex items-center justify-between bg-[#08090a]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-zinc-900 border border-zinc-700/80 flex items-center justify-center text-zinc-100 shadow-subtle">
              <Cpu className="w-3.5 h-3.5 text-zinc-200" />
            </div>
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
            onClick={logout}
            title="Log out of session"
            className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  )
}
