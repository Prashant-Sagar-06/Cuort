import React, { useState, useEffect } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../services/api'
import type { Ticket, TicketMessage } from '../../services/api'
import { Sidebar } from '../../components/Sidebar'
import { StatusBadge } from '../../components/Badge'
import { 
  Plus, 
  Send, 
  CheckCircle, 
  RefreshCw, 
  Sparkles, 
  HelpCircle,
  Clock,
  ArrowRight
} from 'lucide-react'

export const CustomerPortal: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [messages, setMessages] = useState<TicketMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // New ticket modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [newSubject, setNewSubject] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newCategory, setNewCategory] = useState('General')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchTickets = async () => {
    try {
      const res = await api.get<Ticket[]>('/tickets')
      setTickets(res.data)
      if (res.data.length > 0 && !selectedTicket) {
        loadTicketDetail(res.data[0].id)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const loadTicketDetail = async (ticketId: string) => {
    try {
      const res = await api.get(`/tickets/${ticketId}`)
      setSelectedTicket(res.data)
      setMessages(res.data.messages || [])
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    let ignore = false
    const init = async () => {
      try {
        const res = await api.get<Ticket[]>('/tickets')
        if (!ignore) {
          setTickets(res.data)
          if (res.data.length > 0) {
            void loadTicketDetail(res.data[0].id)
          }
        }
      } catch (err) {
        console.error(err)
      } finally {
        if (!ignore) {
          setLoading(false)
        }
      }
    }
    void init()
    return () => {
      ignore = true
    }
  }, [])

  // Poll briefly while the background 5-agent workflow processes a newly opened ticket
  useEffect(() => {
    if (!selectedTicket || selectedTicket.status !== 'open' || selectedTicket.summary) {
      return
    }
    let attempts = 0
    const interval = setInterval(async () => {
      attempts += 1
      if (attempts > 10) {
        clearInterval(interval)
        return
      }
      try {
        const [ticketRes, listRes] = await Promise.all([
          api.get<Ticket>(`/tickets/${selectedTicket.id}`),
          api.get<Ticket[]>('/tickets')
        ])
        setSelectedTicket(ticketRes.data)
        setMessages(ticketRes.data.messages || [])
        setTickets(listRes.data)
        if (ticketRes.data.summary || ticketRes.data.status !== 'open') {
          clearInterval(interval)
        }
      } catch {
        clearInterval(interval)
      }
    }, 3000)
    return () => clearInterval(interval)
  }, [selectedTicket])

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchTickets()
    if (selectedTicket) {
      await loadTicketDetail(selectedTicket.id)
    }
    setTimeout(() => setRefreshing(false), 400)
  }

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyText.trim() || !selectedTicket) return
    setSendingReply(true)
    try {
      await api.post(`/tickets/${selectedTicket.id}/messages`, {
        message: replyText.trim(),
        is_internal_note: false
      })
      setReplyText('')
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch {
      alert('Failed to send reply')
    } finally {
      setSendingReply(false)
    }
  }

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const res = await api.post<Ticket>('/tickets', {
        subject: newSubject,
        description: newDescription,
        category: newCategory
      })
      setIsModalOpen(false)
      setNewSubject('')
      setNewDescription('')
      await fetchTickets()
      await loadTicketDetail(res.data.id)
    } catch (err: unknown) {
      const detail = isAxiosError<{ detail?: string }>(err) ? err.response?.data?.detail : undefined
      setError(detail || 'Failed to submit ticket.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleResolveTicket = async () => {
    if (!selectedTicket) return
    if (!confirm('Are you satisfied and want to mark this inquiry as resolved?')) return
    try {
      await api.patch(`/tickets/${selectedTicket.id}/status`, { status: 'resolved' })
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch {
      alert('Failed to update ticket status')
    }
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#08090a] text-zinc-100 font-sans antialiased selection:bg-zinc-700 selection:text-white md:flex-row">
      <Sidebar activeCount={tickets.filter(t => t.status !== 'resolved' && t.status !== 'closed').length} />

      {/* Main Workspace */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#0c0d0e]">
        {/* Top Header bar */}
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-800/80 bg-[#090a0c] px-3 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <h2 className="truncate text-xs font-semibold tracking-tight text-zinc-100 sm:text-sm">Customer Support Portal</h2>
            <div className="h-4 w-px bg-zinc-800" />
            <div className="hidden items-center gap-1.5 text-xs text-zinc-400 font-mono sm:flex">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>Support Desk Online</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-all cursor-pointer"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-zinc-200' : ''}`} />
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-2 text-xs font-semibold tracking-tight text-zinc-950 shadow-subtle transition-all hover:bg-zinc-200 active:scale-[0.98] sm:px-3.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New request</span>
            </button>
          </div>
        </header>

        {/* Content split pane */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Tickets list column */}
          <div className="flex h-48 w-full shrink-0 flex-col border-b border-zinc-800/80 bg-[#090a0c]/60 md:h-auto md:w-80 md:border-b-0 md:border-r">
            <div className="p-3 border-b border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400 font-medium bg-[#08090a]/40">
              <span className="font-mono text-[11px] text-zinc-400 uppercase tracking-wider">
                Support Tickets ({tickets.length})
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/40">
              {loading ? (
                <div className="p-8 text-center text-xs text-zinc-500 font-mono">Loading your tickets...</div>
              ) : tickets.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500 flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 mb-3">
                    <HelpCircle className="w-5 h-5 text-zinc-500" />
                  </div>
                  <p className="font-medium text-zinc-400">No support tickets found</p>
                  <p className="text-[11px] text-zinc-500 mt-1 max-w-[200px]">
                    Have a question or need assistance? Submit a request and our team will help you.
                  </p>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="mt-4 px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors"
                  >
                    Create Ticket
                  </button>
                </div>
              ) : (
                tickets.map((t) => {
                  const isSelected = selectedTicket?.id === t.id
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => loadTicketDetail(t.id)}
                      aria-pressed={isSelected}
                      className={`relative block w-full p-3.5 text-left transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-zinc-400 ${
                        isSelected
                          ? 'bg-zinc-800/80 border-l-2 border-zinc-200'
                          : 'hover:bg-zinc-900/60'
                      }`}
                    >
                      <span className="flex items-center justify-between mb-1.5">
                        <span className="text-[11px] font-mono text-zinc-400 font-medium">{t.ticket_number}</span>
                        <StatusBadge status={t.status} />
                      </span>
                      <span className="block text-xs font-medium text-zinc-200 line-clamp-1 mb-1 tracking-tight">
                        {t.subject}
                      </span>
                      <span className="block text-[11px] text-zinc-500 line-clamp-2 leading-relaxed">
                        {t.description}
                      </span>
                      <span className="flex items-center justify-between mt-2.5 pt-2 border-t border-zinc-800/40 text-[10px] text-zinc-500 font-mono">
                        <span className="text-zinc-400">{t.category}</span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5 text-zinc-600" />
                          {new Date(t.created_at).toLocaleDateString()}
                        </span>
                      </span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Ticket detail & conversation column */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#0c0d0e]">
            {selectedTicket ? (
              <>
                {/* Ticket Header */}
                <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-zinc-800/80 bg-[#0a0b0d] p-4 sm:p-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                        {selectedTicket.ticket_number}
                      </span>
                      <StatusBadge status={selectedTicket.status} />
                      <span className="text-xs text-zinc-400 font-mono">• {selectedTicket.category}</span>
                    </div>
                    <h3 className="text-base font-semibold text-zinc-100 tracking-tight">
                      {selectedTicket.subject}
                    </h3>
                  </div>

                  {selectedTicket.status !== 'resolved' && selectedTicket.status !== 'closed' && (
                    <button
                      onClick={handleResolveTicket}
                      className="px-3 py-1.5 rounded-lg border border-emerald-900/60 bg-emerald-950/20 hover:bg-emerald-950/40 text-xs font-medium text-emerald-300 transition-all flex items-center gap-1.5 cursor-pointer shadow-subtle"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Mark as Resolved</span>
                    </button>
                  )}
                </div>

                {/* Agent 1 Structured Summary Banner (Visible to customer) */}
                {selectedTicket.summary && (
                  <div className="mx-4 mt-4 rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3.5 text-xs shadow-xs sm:mx-6">
                    <div className="flex items-center gap-1.5 text-zinc-400 font-medium mb-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 font-semibold">
                        Automated Issue Summary
                      </span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed font-sans">{selectedTicket.summary}</p>
                  </div>
                )}

                {/* Conversation Feed */}
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                  {messages.map((m) => {
                    const isMe = m.sender_type === 'customer'
                    const isAi = m.sender_type === 'ai'
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-2 mb-1 text-[11px] text-zinc-500 font-mono">
                          <span className="font-medium text-zinc-300">
                            {isMe ? 'You' : isAi ? 'Cuort AI Assistant' : m.sender_name || 'Support Specialist'}
                          </span>
                          <span>•</span>
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>

                        <div
                          className={`max-w-xl p-4 rounded-xl text-xs leading-relaxed ${
                            isMe
                              ? 'bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-subtle'
                              : isAi
                              ? 'bg-[#101216] text-zinc-200 border border-zinc-800/80 shadow-subtle'
                              : 'bg-zinc-900 text-zinc-200 border border-zinc-800'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.message}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Message input */}
                {selectedTicket.status !== 'closed' ? (
                  <form onSubmit={handleSendReply} className="p-4 border-t border-zinc-800/80 bg-[#090a0c] shrink-0">
                    <div className="relative">
                      <textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Type your message to support..."
                        className="w-full p-3.5 pr-24 rounded-lg bg-zinc-900/60 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all resize-none font-sans"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        className="absolute bottom-3.5 right-3.5 px-3 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold tracking-tight transition-all disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shadow-subtle active:scale-[0.98]"
                      >
                        <Send className="w-3 h-3" />
                        <span>Send</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-4 border-t border-zinc-800 text-center text-xs text-zinc-500 font-mono">
                    This inquiry has been closed. Submit a new ticket if you require further assistance.
                  </div>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 text-xs font-mono">
                Select a ticket from the left queue to view messages.
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Modal: New Ticket */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-xs">
          <div className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-800/80 bg-[#0f1012] p-5 shadow-card sm:p-6">
            <h3 className="text-base font-semibold tracking-tight text-zinc-100 mb-1">
              Submit Support Request
            </h3>
            <p className="text-xs text-zinc-400 mb-5 leading-relaxed">
              Submit your inquiry and our support team, assisted by verified knowledge-base search, will review and respond promptly.
            </p>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-950/40 border border-rose-900/50 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Subject</label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g. Inquiring about refund policy for order #CU-9921"
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-zinc-500 transition-all font-sans"
                >
                  <option value="Delivery & Shipping">Delivery & Shipping</option>
                  <option value="Billing & Refund">Billing & Refund</option>
                  <option value="Product Issue">Product Issue</option>
                  <option value="Account & Security">Account & Security</option>
                  <option value="Technical Support">Technical Support</option>
                  <option value="General">General Inquiry</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Inquiry Details</label>
                <textarea
                  rows={4}
                  required
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Provide order numbers, purchase date, or technical errors..."
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all resize-none font-sans"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-900 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold tracking-tight transition-all disabled:opacity-50 flex items-center gap-1.5 shadow-subtle cursor-pointer active:scale-[0.98]"
                >
                  {submitting ? 'Orchestrating AI Response...' : 'Submit Inquiry'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
