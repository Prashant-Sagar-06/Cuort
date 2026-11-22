import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Cpu, ArrowRight, ShieldCheck, UserCheck, Headset, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../services/api'

export const AuthPage: React.FC = () => {
  const { login, register, quickDemoLogin } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'signin' | 'register'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<UserRole>('customer')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (mode === 'signin') {
        await login(email, password)
      } else {
        await register(email, password, fullName, role)
      }
      navigate('/')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Authentication failed. Please verify your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const handleDemo = async (demoRole: UserRole) => {
    setError(null)
    setLoading(true)
    try {
      await quickDemoLogin(demoRole)
      navigate('/')
    } catch {
      setError('Failed to initiate demo session.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#08090a] text-zinc-100 flex flex-col justify-center items-center p-4 antialiased selection:bg-zinc-700 selection:text-white relative overflow-hidden">
      {/* Subtle ambient lighting */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-zinc-800/10 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-[440px] w-full relative z-10">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-700/80 flex items-center justify-center text-zinc-100 shadow-card mb-3.5">
            <Cpu className="w-5 h-5 text-zinc-200" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Cuort Platform</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Enterprise Autonomous Support & Multi-Agent Orchestration
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-[#0f1012] border border-zinc-800/80 rounded-xl p-6 shadow-card">
          {/* Segmented Tab */}
          <div className="flex p-1 rounded-lg bg-zinc-900/90 border border-zinc-800 mb-6 text-xs font-medium">
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(null) }}
              className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                mode === 'signin' 
                  ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null) }}
              className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                mode === 'register' 
                  ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-950/40 border border-rose-900/50 text-xs text-rose-300 flex items-start gap-2 shadow-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Sarah Chen"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-zinc-300">Password</label>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Account Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-zinc-500 transition-all font-sans"
                >
                  <option value="customer">Customer (Ticket Submission & Tracking)</option>
                  <option value="support_agent">Support Agent (Review, Edit & Approve AI Replies)</option>
                  <option value="admin">Administrator (Knowledge Base, RAG Sandbox & Analytics)</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2 px-3.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold tracking-tight transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 shadow-subtle cursor-pointer active:scale-[0.99]"
            >
              {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In to Workspace' : 'Create Cuort Account'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Quick 1-Click Evaluation Personas */}
          <div className="mt-6 pt-5 border-t border-zinc-800/80">
            <span className="block text-[10px] font-semibold text-zinc-400 mb-2.5 text-center uppercase tracking-wider font-mono">
              1-Click Persona Quickstart
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemo('customer')}
                className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left flex flex-col items-center text-center group cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-zinc-400 group-hover:text-zinc-200 mb-1.5 transition-colors" />
                <span className="text-[11px] font-semibold text-zinc-200 tracking-tight">Customer</span>
                <span className="text-[9px] text-zinc-500 font-mono mt-0.5">Submit & Track</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('support_agent')}
                className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left flex flex-col items-center text-center group cursor-pointer"
              >
                <Headset className="w-4 h-4 text-blue-400 group-hover:text-blue-300 mb-1.5 transition-colors" />
                <span className="text-[11px] font-semibold text-zinc-200 tracking-tight">Agent</span>
                <span className="text-[9px] text-zinc-500 font-mono mt-0.5">Triage & Copilot</span>
              </button>

              <button
                type="button"
                onClick={() => handleDemo('admin')}
                className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left flex flex-col items-center text-center group cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-amber-400 group-hover:text-amber-300 mb-1.5 transition-colors" />
                <span className="text-[11px] font-semibold text-zinc-200 tracking-tight">Admin</span>
                <span className="text-[9px] text-zinc-500 font-mono mt-0.5">pgvector & Stats</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center mt-6 text-[11px] text-zinc-500 font-mono tracking-tight">
          Cuort Autonomous AI Helpdesk • LangGraph 5-Agent Orchestration
        </div>
      </div>
    </div>
  )
}
