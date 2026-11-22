import React, { useState, useEffect } from 'react'
import { api } from '../../services/api'
import type { Ticket, TicketMessage, AgentRun, TicketStatus } from '../../services/api'
import { Sidebar } from '../../components/Sidebar'
import { StatusBadge, PriorityBadge, SentimentBadge } from '../../components/Badge'
import { AgentRunTimeline } from '../../components/AgentRunTimeline'
import { useAuth } from '../../context/AuthContext'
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
  User as UserIcon
} from 'lucide-react'

export const SupportDashboard: React.FC = () => {
  const { user } = useAuth()
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)
  const [messages, setMessages] = useState<TicketMessage[]>([])
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Filter & Search
  const [filterTab, setFilterTab] = useState<'all' | 'needs_approval' | 'escalated' | 'resolved'>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Reply state
  const [replyText, setReplyText] = useState('')
  const [isInternalNote, setIsInternalNote] = useState(false)
  const [sendingReply, setSendingReply] = useState(false)

  // AI draft edit state
  const [editableDraft, setEditableDraft] = useState('')
  const [approvingDraft, setApprovingDraft] = useState(false)

  // Sidebar inspector
  const [showInspector, setShowInspector] = useState(true)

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
    fetchTickets()
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    await fetchTickets()
    if (selectedTicket) {
      await loadTicketDetail(selectedTicket.id)
    }
    setTimeout(() => setRefreshing(false), 400)
  }

  // Filtered tickets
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
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to approve draft.')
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
    <div className="flex h-screen bg-[#08090a] text-zinc-100 overflow-hidden font-sans antialiased selection:bg-zinc-700 selection:text-white">
      <Sidebar 
        activeCount={tickets.filter(t => t.status !== 'resolved' && t.status !== 'closed').length}
        approvalCount={approvalCount}
      />

      {/* Main Workbench */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#0c0d0e]">
        {/* Top Header Bar */}
        <header className="h-14 px-6 border-b border-zinc-800/80 flex items-center justify-between bg-[#090a0c] shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-100">Agent Triage Queue</h2>
            
            {/* Filter Tabs */}
            <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium">
              <button
                onClick={() => setFilterTab('all')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  filterTab === 'all' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                All ({tickets.length})
              </button>
              <button
                onClick={() => setFilterTab('needs_approval')}
                className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                  filterTab === 'needs_approval' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span>Needs Approval</span>
                {approvalCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono font-bold">
                    {approvalCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setFilterTab('escalated')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  filterTab === 'escalated' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Escalated
              </button>
              <button
                onClick={() => setFilterTab('resolved')}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  filterTab === 'resolved' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Resolved
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-all cursor-pointer"
              title="Refresh queue"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-zinc-200' : ''}`} />
            </button>
            <button
              onClick={() => setShowInspector(!showInspector)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium tracking-tight transition-all flex items-center gap-1.5 cursor-pointer shadow-subtle ${
                showInspector 
                  ? 'border-zinc-700 bg-zinc-800 text-zinc-100 font-semibold' 
                  : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 text-zinc-400" />
              <span>Agent Telemetry</span>
            </button>
          </div>
        </header>

        {/* Content Split: Left List + Center Workspace + Optional Right Inspector */}
        <div className="flex-1 flex min-h-0">
          {/* Ticket Queue List */}
          <div className="w-80 border-r border-zinc-800/80 flex flex-col bg-[#090a0c]/60 shrink-0">
            {/* Search box */}
            <div className="p-3 border-b border-zinc-800/80 bg-[#08090a]/40">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by ID, subject, customer..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600 transition-all font-sans"
                />
              </div>
            </div>

            {/* Ticket Cards list */}
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/40">
              {loading ? (
                <div className="p-8 text-center text-xs text-zinc-500 font-mono">Loading queue...</div>
              ) : filteredTickets.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">No tickets found in this view.</div>
              ) : (
                filteredTickets.map((t) => {
                  const isSelected = selectedTicket?.id === t.id
                  return (
                    <div
                      key={t.id}
                      onClick={() => loadTicketDetail(t.id)}
                      className={`p-3.5 cursor-pointer transition-all relative ${
                        isSelected
                          ? 'bg-zinc-800/80 border-l-2 border-zinc-200 shadow-subtle'
                          : 'hover:bg-zinc-900/60'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-mono text-zinc-400 font-semibold">{t.ticket_number}</span>
                          {t.needs_human_approval && (
                            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Requires Human Review" />
                          )}
                        </div>
                        <StatusBadge status={t.status} />
                      </div>

                      <h4 className="text-xs font-medium text-zinc-100 line-clamp-1 mb-1.5 tracking-tight">
                        {t.subject}
                      </h4>

                      <div className="flex items-center gap-1.5 mb-2">
                        <PriorityBadge priority={t.priority} />
                        <SentimentBadge sentiment={t.sentiment} />
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-zinc-500 font-mono pt-2 border-t border-zinc-800/40">
                        <span className="truncate max-w-[120px] text-zinc-400">{t.customer_name || 'Customer'}</span>
                        <span>{new Date(t.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Central Ticket Workbench Pane */}
          <div className="flex-1 flex flex-col min-w-0 bg-[#0c0d0e]">
            {selectedTicket ? (
              <>
                {/* Workbench Header */}
                <div className="p-5 border-b border-zinc-800/80 bg-[#090a0c] flex items-start justify-between shrink-0">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-medium text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
                        {selectedTicket.ticket_number}
                      </span>
                      <StatusBadge status={selectedTicket.status} />
                      <PriorityBadge priority={selectedTicket.priority} />
                      <SentimentBadge sentiment={selectedTicket.sentiment} />
                      {selectedTicket.target_team && (
                        <span className="text-[10px] text-zinc-400 font-mono bg-zinc-900/90 px-2 py-0.5 rounded border border-zinc-800">
                          Team: {selectedTicket.target_team}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-zinc-100 tracking-tight">
                      {selectedTicket.subject}
                    </h3>
                    <div className="text-xs text-zinc-400 flex items-center gap-1.5 font-sans">
                      <UserIcon className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{selectedTicket.customer_name}</span>
                      <span className="text-zinc-600">•</span>
                      <span className="text-zinc-500 font-mono">{selectedTicket.customer_email}</span>
                    </div>
                  </div>

                  {/* Actions dropdown */}
                  <div className="flex items-center gap-2">
                    {!selectedTicket.assigned_agent_id && (
                      <button
                        onClick={handleAssignToMe}
                        className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 transition-all flex items-center gap-1.5 cursor-pointer shadow-subtle active:scale-[0.98]"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Assign to Me</span>
                      </button>
                    )}
                    <select
                      value={selectedTicket.status}
                      onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900 text-xs text-zinc-200 focus:outline-none focus:border-zinc-600 transition-all font-sans cursor-pointer"
                    >
                      <option value="open">Status: Open</option>
                      <option value="in_progress">Status: In Progress</option>
                      <option value="waiting_customer">Status: Waiting Customer</option>
                      <option value="escalated">Status: Escalated</option>
                      <option value="resolved">Status: Resolved</option>
                      <option value="closed">Status: Closed</option>
                    </select>
                  </div>
                </div>

                {/* Agent 1 Summary Card */}
                {selectedTicket.summary && (
                  <div className="mx-6 mt-4 p-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 text-xs shadow-xs">
                    <div className="flex items-center gap-1.5 text-zinc-400 font-medium mb-1">
                      <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="uppercase text-[10px] tracking-wider text-zinc-500 font-semibold font-mono">
                        Agent 1 Issue Summary
                      </span>
                    </div>
                    <p className="text-zinc-300 leading-relaxed font-sans">{selectedTicket.summary}</p>
                  </div>
                )}

                {/* Agent 4 + 5 AI Suggested Reply Card (Human Review) */}
                {selectedTicket.needs_human_approval && selectedTicket.suggested_reply && (
                  <div className="mx-6 mt-4 p-4 rounded-xl border border-amber-900/50 bg-[#16120c]/70 shadow-glow-amber">
                    <div className="flex items-center justify-between mb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        <span className="text-xs font-semibold text-amber-300 tracking-tight">
                          Agent 4 Suggested Response (Pending Human Approval)
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-amber-500/90 flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3 text-amber-400" />
                        <span>Agent 5: Safety Guardrails Engaged</span>
                      </span>
                    </div>

                    <p className="text-[11px] text-zinc-400 mb-2 font-sans">
                      Review, adjust, or refine the AI draft before releasing it directly to the customer:
                    </p>

                    <textarea
                      rows={4}
                      value={editableDraft}
                      onChange={(e) => setEditableDraft(e.target.value)}
                      className="w-full p-3.5 rounded-lg bg-zinc-950/90 border border-zinc-800 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:border-amber-700/80 transition-all resize-none font-sans"
                    />

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-amber-900/40">
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {editableDraft.length} characters • Grounded in knowledge docs
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleApproveDraft}
                          disabled={approvingDraft || !editableDraft.trim()}
                          className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-semibold tracking-tight transition-all flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-subtle active:scale-[0.98]"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{approvingDraft ? 'Releasing Response...' : 'Approve & Send to Customer'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Conversation Thread Feed */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {messages.map((m) => {
                    const isInternal = m.is_internal_note
                    const isAi = m.sender_type === 'ai'
                    const isCustomer = m.sender_type === 'customer'

                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                      >
                        <div className="flex items-center gap-2 mb-1 text-[11px] text-zinc-500 font-mono">
                          <span className="font-medium text-zinc-300">
                            {isInternal ? '🔒 Internal Note' : isAi ? 'Cuort AI Assistant' : m.sender_name || 'Agent'}
                          </span>
                          <span>•</span>
                          <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>

                        <div
                          className={`max-w-xl p-4 rounded-xl text-xs leading-relaxed ${
                            isInternal
                              ? 'bg-amber-950/20 text-amber-200 border border-amber-900/40 shadow-subtle'
                              : isCustomer
                              ? 'bg-zinc-900 text-zinc-200 border border-zinc-800'
                              : isAi
                              ? 'bg-[#101216] text-zinc-200 border border-zinc-800 shadow-subtle'
                              : 'bg-zinc-800 text-zinc-100 border border-zinc-700 shadow-subtle'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.message}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Reply Form */}
                <form onSubmit={handleSendReply} className="p-4 border-t border-zinc-800/80 bg-[#090a0c] shrink-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(false)}
                        className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                          !isInternalNote 
                            ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-medium' 
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        Public Customer Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(true)}
                        className={`px-3 py-1 rounded-md transition-all flex items-center gap-1 cursor-pointer ${
                          isInternalNote 
                            ? 'bg-amber-950/70 text-amber-300 border border-amber-900/60 shadow-subtle font-medium' 
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        <Lock className="w-3 h-3" />
                        <span>Private Internal Note</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={isInternalNote ? "Leave a private note for your team (customer will not see this)..." : "Write a direct response to the customer..."}
                      className={`w-full p-3.5 pr-24 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition-all resize-none font-sans ${
                        isInternalNote 
                          ? 'bg-amber-950/10 border border-amber-900/50 focus:border-amber-700'
                          : 'bg-zinc-900/70 border border-zinc-800 focus:border-zinc-600 focus:ring-1 focus:ring-zinc-600'
                      }`}
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="absolute bottom-3.5 right-3.5 px-3.5 py-1.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold tracking-tight transition-all disabled:opacity-40 flex items-center gap-1.5 cursor-pointer shadow-subtle active:scale-[0.98]"
                    >
                      <Send className="w-3 h-3" />
                      <span>{isInternalNote ? 'Save Note' : 'Send'}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 text-xs font-mono">
                Select a ticket from the left queue to view workbench.
              </div>
            )}
          </div>

          {/* Right Inspector Drawer: Multi-Agent Runs & Telemetry */}
          {showInspector && selectedTicket && (
            <div className="w-[380px] border-l border-zinc-800/80 flex flex-col bg-[#090a0c] shrink-0">
              <div className="h-14 px-4 border-b border-zinc-800/80 flex items-center justify-between bg-[#08090a]">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-zinc-400" />
                  <span className="text-xs font-semibold text-zinc-100 tracking-tight">Agent Telemetry</span>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-900 px-1.5 py-0.2 rounded border border-zinc-800">
                    5-Agent Graph
                  </span>
                </div>
                <button
                  onClick={() => setShowInspector(false)}
                  className="p-1 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/80 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <AgentRunTimeline runs={agentRuns} />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
