import React, { useState, useEffect } from 'react'
import { isAxiosError } from 'axios'
import { api } from '../../services/api'
import type { Ticket, TicketMessage, AgentRun, TicketStatus } from '../../services/api'
import { Sidebar } from '../../components/Sidebar'
import { StatusBadge, PriorityBadge } from '../../components/Badge'
import { AgentRunTimeline } from '../../components/AgentRunTimeline'
import { useAuth } from '../../context/useAuth'
import {
  Send,
  Check,
  Sparkles,
  UserCheck,
  Cpu,
  Search,
  RefreshCw,
  X,
  Lock,
  ShieldAlert,
  User as UserIcon,
  ChevronRight,
  MessageSquare
} from 'lucide-react'

export const SupportDashboard: React.FC = () => {
  const { user } = useAuth()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [messages, setMessages] = useState<TicketMessage[]>([])
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [filterTab, setFilterTab] = useState<'all' | 'needs_approval' | 'escalated' | 'resolved'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [replyText, setReplyText] = useState('')
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [sendingReply, setSendingReply] = useState(false)

  const [editableDraft, setEditableDraft] = useState('')
  const [approvingDraft, setApprovingDraft] = useState(false)

  const [showInspector, setShowInspector] = useState(false)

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
      const [ticketRes, timelineRes] = await Promise.all([
        api.get<Ticket>(`/tickets/${ticketId}`),
        api.get<{ agent_runs: AgentRun[] }>(`/tickets/${ticketId}/timeline`)
      ])
      setSelectedTicket(ticketRes.data)
      setMessages(ticketRes.data.messages || [])
      setAgentRuns(timelineRes.data.agent_runs || [])
      setEditableDraft(ticketRes.data.suggested_reply || '')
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
        if (!ignore) setLoading(false)
      }
    }
    void init()
    return () => { ignore = true }
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchTickets()
    if (selectedTicket) await loadTicketDetail(selectedTicket.id)
    setTimeout(() => setRefreshing(false), 400)
  }

  const filteredTickets = tickets.filter((t) => {
    const matchesSearch =
      t.ticket_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) || false
    if (!matchesSearch) return false
    if (filterTab === 'needs_approval') return t.needs_human_approval
    if (filterTab === 'escalated') return t.status === 'escalated'
    if (filterTab === 'resolved') return t.status === 'resolved' || t.status === 'closed'
    return true
  })

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyText.trim() || !selectedTicket) return
    setSendingReply(true)
    try {
      await api.post(`/tickets/${selectedTicket.id}/messages`, {
        message: replyText.trim(),
        is_internal_note: isInternalNote
      })
      setReplyText('')
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch {
      alert('Failed to send message')
    } finally {
      setSendingReply(false)
    }
  }

  const handleApproveDraft = async () => {
    if (!selectedTicket) return
    setApprovingDraft(true)
    try {
      await api.post(`/tickets/${selectedTicket.id}/approve`, {
        edited_message: editableDraft.trim()
      })
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch (err: unknown) {
      const detail = isAxiosError<{ detail?: string }>(err) ? err.response?.data?.detail : undefined
      alert(detail || 'Failed to approve draft.')
    } finally {
      setApprovingDraft(false)
    }
  }

  const handleAssignToMe = async () => {
    if (!selectedTicket || !user) return
    try {
      await api.post(`/tickets/${selectedTicket.id}/assign`, { agent_id: user.id })
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch {
      alert('Failed to assign ticket')
    }
  }

  const handleStatusChange = async (status: TicketStatus) => {
    if (!selectedTicket) return
    try {
      await api.patch(`/tickets/${selectedTicket.id}/status`, { status })
      await loadTicketDetail(selectedTicket.id)
      await fetchTickets()
    } catch {
      alert('Failed to update status')
    }
  }

  const approvalCount = tickets.filter(t => t.needs_human_approval).length

  return (
    <div className="flex h-screen bg-[#09090b] text-zinc-100 overflow-hidden font-sans antialiased">
      <Sidebar
        activeCount={tickets.filter(t => t.status !== 'resolved' && t.status !== 'closed').length}
        approvalCount={approvalCount}
      />

      <main className="flex-1 flex min-h-0 overflow-hidden">

        {/* ── Left column: ticket list ─────────────────────── */}
        <div className="w-72 shrink-0 border-r border-zinc-800 flex flex-col bg-[#09090b]">

          {/* List header */}
          <div className="px-4 pt-5 pb-3 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-zinc-100">Tickets</h2>
              <button
                onClick={handleRefresh}
                className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* Search */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-zinc-600 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tickets…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-800/60 border border-zinc-700/50 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-500 transition-colors"
              />
            </div>

            {/* Filter tabs */}
            <div className="flex gap-1 text-xs">
              {(['all', 'needs_approval', 'escalated', 'resolved'] as const).map(tab => {
                const labels: Record<string, string> = {
                  all: 'All',
                  needs_approval: 'Review',
                  escalated: 'Escalated',
                  resolved: 'Resolved'
                }
                return (
                  <button
                    key={tab}
                    onClick={() => setFilterTab(tab)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer relative ${
                      filterTab === tab
                        ? 'bg-zinc-800 text-zinc-100'
                        : 'text-zinc-500 hover:text-zinc-300'
                    }`}
                  >
                    {labels[tab]}
                    {tab === 'needs_approval' && approvalCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-zinc-900 text-[8px] font-bold flex items-center justify-center">
                        {approvalCount}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Ticket list */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center text-xs text-zinc-600">Loading…</div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-600">No tickets found.</div>
            ) : (
              filteredTickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id
                return (
                  <button
                    key={t.id}
                    onClick={() => loadTicketDetail(t.id)}
                    className={`w-full text-left px-4 py-3.5 border-b border-zinc-800/60 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-800/70 border-l-2 border-l-zinc-300'
                        : 'hover:bg-zinc-800/30'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-mono text-zinc-500">{t.ticket_number}</span>
                      <div className="flex items-center gap-1.5">
                        {t.needs_human_approval && (
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Needs review" />
                        )}
                        <StatusBadge status={t.status} />
                      </div>
                    </div>
                    <p className="text-xs font-medium text-zinc-200 line-clamp-1 mb-1.5">{t.subject}</p>
                    <div className="flex items-center justify-between">
                      <PriorityBadge priority={t.priority} />
                      <span className="text-[10px] text-zinc-600 font-mono">
                        {new Date(t.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* ── Centre: ticket workbench ─────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#0c0d0f]">
          {selectedTicket ? (
            <>
              {/* Ticket header */}
              <div className="px-6 py-4 border-b border-zinc-800 shrink-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="text-[10px] font-mono text-zinc-500 bg-zinc-800/70 px-2 py-0.5 rounded">
                      {selectedTicket.ticket_number}
                    </span>
                    <StatusBadge status={selectedTicket.status} />
                    <PriorityBadge priority={selectedTicket.priority} />
                    {selectedTicket.target_team && (
                      <span className="text-[10px] font-mono text-zinc-500 bg-zinc-800/70 px-2 py-0.5 rounded">
                        {selectedTicket.target_team}
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100 mb-1">{selectedTicket.subject}</h3>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <UserIcon className="w-3.5 h-3.5" />
                    <span>{selectedTicket.customer_name}</span>
                    {selectedTicket.customer_email && (
                      <>
                        <span className="text-zinc-700">·</span>
                        <span className="font-mono text-zinc-600">{selectedTicket.customer_email}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  {!selectedTicket.assigned_agent_id && (
                    <button
                      onClick={handleAssignToMe}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700/70 bg-zinc-800/60 hover:bg-zinc-800 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Assign to me
                    </button>
                  )}
                  <select
                    value={selectedTicket.status}
                    onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                    className="px-3 py-1.5 rounded-lg border border-zinc-700/70 bg-zinc-800/60 text-xs text-zinc-200 focus:outline-none focus:border-zinc-500 transition-colors cursor-pointer"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="waiting_customer">Waiting Customer</option>
                    <option value="escalated">Escalated</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                  <button
                    onClick={() => setShowInspector(!showInspector)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      showInspector
                        ? 'border-zinc-600 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-700/70 bg-zinc-800/40 text-zinc-500 hover:text-zinc-300'
                    }`}
                    title="AI Agent Telemetry"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Telemetry</span>
                  </button>
                </div>
              </div>

              {/* AI Summary banner */}
              {selectedTicket.summary && (
                <div className="mx-6 mt-4 px-4 py-3 rounded-lg bg-zinc-800/40 border border-zinc-700/50 text-xs text-zinc-300 flex items-start gap-2.5">
                  <Sparkles className="w-3.5 h-3.5 text-zinc-400 mt-0.5 shrink-0" />
                  <p className="leading-relaxed">{selectedTicket.summary}</p>
                </div>
              )}

              {/* AI Draft review card */}
              {selectedTicket.needs_human_approval && selectedTicket.suggested_reply && (
                <div className="mx-6 mt-3 rounded-lg border border-amber-800/40 bg-amber-950/10">
                  <div className="px-4 py-3 border-b border-amber-800/30 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      <span>AI Draft — Pending Review</span>
                    </div>
                    <span className="text-[10px] font-mono text-amber-600">{editableDraft.length} chars</span>
                  </div>
                  <div className="p-4">
                    <textarea
                      rows={3}
                      value={editableDraft}
                      onChange={(e) => setEditableDraft(e.target.value)}
                      className="w-full p-3 rounded-lg bg-zinc-900/80 border border-zinc-700/50 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-zinc-600 resize-none transition-colors"
                    />
                    <div className="mt-2.5 flex justify-end">
                      <button
                        onClick={handleApproveDraft}
                        disabled={approvingDraft || !editableDraft.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-900 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {approvingDraft ? 'Sending…' : 'Approve & Send'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Conversation thread */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-xs text-zinc-600 gap-2">
                    <MessageSquare className="w-6 h-6 text-zinc-700" />
                    <span>No messages yet</span>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isInternal = m.is_internal_note
                    const isAi = m.sender_type === 'ai'
                    const isCustomer = m.sender_type === 'customer'

                    return (
                      <div key={m.id} className={`flex flex-col gap-1 ${isCustomer ? 'items-start' : 'items-end'}`}>
                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-600">
                          <span className="text-zinc-400 font-medium">
                            {isInternal ? 'Internal note' : isAi ? 'AI Assistant' : m.sender_name || 'Agent'}
                          </span>
                          <span>·</span>
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <div className={`max-w-lg px-4 py-2.5 rounded-xl text-xs leading-relaxed ${
                          isInternal
                            ? 'bg-amber-950/20 text-amber-200/90 border border-amber-900/30'
                            : isCustomer
                            ? 'bg-zinc-800/70 text-zinc-200 border border-zinc-700/40'
                            : isAi
                            ? 'bg-zinc-900 text-zinc-300 border border-zinc-700/40'
                            : 'bg-zinc-800 text-zinc-100 border border-zinc-700/50'
                        }`}>
                          {isInternal && (
                            <div className="flex items-center gap-1.5 mb-1.5 text-amber-500 text-[10px] font-medium">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Internal note — not visible to customer</span>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap">{m.message}</p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Reply composer */}
              <div className="border-t border-zinc-800 bg-[#09090b] px-6 py-4 shrink-0">
                <div className="flex items-center gap-2 mb-2.5">
                  <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-800/50 p-0.5 text-xs gap-0.5">
                    <button
                      type="button"
                      onClick={() => setIsInternalNote(false)}
                      className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                        !isInternalNote ? 'bg-zinc-700 text-zinc-100 font-medium' : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsInternalNote(true)}
                      className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                        isInternalNote ? 'bg-amber-950/70 text-amber-300 font-medium' : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      Note
                    </button>
                  </div>
                  <span className="text-[10px] text-zinc-600">
                    {isInternalNote ? 'Only visible to your team' : 'Visible to the customer'}
                  </span>
                </div>

                <form onSubmit={handleSendReply} className="relative">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={isInternalNote ? 'Write a private team note…' : 'Write a reply to the customer…'}
                    className={`w-full px-4 py-3 pr-20 rounded-xl text-xs text-zinc-100 placeholder-zinc-600 focus:outline-none resize-none transition-colors ${
                      isInternalNote
                        ? 'bg-amber-950/10 border border-amber-900/40 focus:border-amber-700/60'
                        : 'bg-zinc-800/60 border border-zinc-700/50 focus:border-zinc-600'
                    }`}
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !replyText.trim()}
                    className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-900 text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    {isInternalNote ? 'Save' : 'Send'}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-zinc-600">
              <ChevronRight className="w-5 h-5" />
              <p className="text-xs">Select a ticket to view the conversation</p>
            </div>
          )}
        </div>

        {/* ── Right: AI Telemetry drawer ───────────────────── */}
        {showInspector && selectedTicket && (
          <div className="w-80 shrink-0 border-l border-zinc-800 flex flex-col bg-[#09090b]">
            <div className="px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-zinc-500" />
                <span className="text-xs font-semibold text-zinc-200">Agent Telemetry</span>
              </div>
              <button
                onClick={() => setShowInspector(false)}
                className="p-1 rounded text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <AgentRunTimeline runs={agentRuns} />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
