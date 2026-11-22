import React from 'react'
import type { TicketPriority, TicketStatus } from '../services/api'
import { 
  AlertCircle, 
  ArrowUp, 
  ArrowDown, 
  Minus, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  Smile,
  Meh,
  Frown
} from 'lucide-react'

export const PriorityBadge: React.FC<{ priority: TicketPriority }> = ({ priority }) => {
  switch (priority) {
    case 'critical':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium tracking-tight bg-rose-950/40 text-rose-300 border border-rose-900/60 shadow-xs">
          <AlertCircle className="w-3 h-3 text-rose-400 shrink-0 animate-pulse" />
          <span>CRITICAL</span>
        </span>
      )
    case 'high':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium tracking-tight bg-amber-950/30 text-amber-300 border border-amber-900/50 shadow-xs">
          <ArrowUp className="w-3 h-3 text-amber-400 shrink-0" />
          <span>HIGH</span>
        </span>
      )
    case 'medium':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium tracking-tight bg-blue-950/30 text-blue-300 border border-blue-900/40 shadow-xs">
          <Minus className="w-3 h-3 text-blue-400 shrink-0" />
          <span>MEDIUM</span>
        </span>
      )
    case 'low':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium tracking-tight bg-zinc-900/70 text-zinc-400 border border-zinc-800 shadow-xs">
          <ArrowDown className="w-3 h-3 text-zinc-500 shrink-0" />
          <span>LOW</span>
        </span>
      )
  }
}

export const StatusBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  switch (status) {
    case 'in_progress':
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-blue-950/40 text-blue-300 border border-blue-900/40 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
          <span>In Progress</span>
        </span>
      )
    case 'escalated':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-rose-950/40 text-rose-300 border border-rose-900/50 shadow-xs">
          <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
          <span>Escalated</span>
        </span>
      )
    case 'waiting_customer':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-950/30 text-amber-300 border border-amber-900/40 shadow-xs">
          <Clock className="w-3 h-3 text-amber-400 shrink-0" />
          <span>Waiting</span>
        </span>
      )
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-950/30 text-emerald-300 border border-emerald-900/40 shadow-xs">
          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
          <span>Resolved</span>
        </span>
      )
    case 'closed':
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-900/90 text-zinc-500 border border-zinc-800/80 shadow-xs">
          Closed
        </span>
      )
    case 'open':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-900 text-zinc-300 border border-zinc-800 shadow-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
          <span>Open</span>
        </span>
      )
  }
}

export const SentimentBadge: React.FC<{ sentiment?: string }> = ({ sentiment }) => {
  if (!sentiment) return null

  const s = sentiment.toLowerCase()
  if (s.includes('positive')) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-950/30 text-emerald-300 border border-emerald-900/40">
        <Smile className="w-2.5 h-2.5 text-emerald-400" />
        <span className="capitalize">{sentiment}</span>
      </span>
    )
  }
  if (s.includes('negative') || s.includes('frustrated') || s.includes('angry')) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-rose-950/40 text-rose-300 border border-rose-900/50">
        <Frown className="w-2.5 h-2.5 text-rose-400" />
        <span className="capitalize">{sentiment}</span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-zinc-900/60 text-zinc-400 border border-zinc-800">
      <Meh className="w-2.5 h-2.5 text-zinc-500" />
      <span className="capitalize">{sentiment}</span>
    </span>
  )
}
