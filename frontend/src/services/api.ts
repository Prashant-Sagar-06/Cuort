import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Types
export type UserRole = 'customer' | 'support_agent' | 'admin'

export interface User {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at: string
}

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical'
export type TicketStatus = 'open' | 'in_progress' | 'escalated' | 'waiting_customer' | 'resolved' | 'closed'
export type SenderType = 'customer' | 'agent' | 'ai' | 'system'

export interface TicketMessage {
  id: string
  ticket_id: string
  sender_id?: string
  sender_name?: string
  sender_type: SenderType
  message: string
  is_internal_note: boolean
  created_at: string
}

export interface Ticket {
  id: string
  ticket_number: string
  customer_id: string
  customer_name?: string
  customer_email?: string
  assigned_agent_id?: string
  assigned_agent_name?: string
  subject: string
  description: string
  category: string
  priority: TicketPriority
  status: TicketStatus
  sentiment?: string
  summary?: string
  suggested_reply?: string
  escalation_reason?: string
  target_team?: string
  needs_human_approval: boolean
  created_at: string
  updated_at: string
  messages?: TicketMessage[]
}

export interface AgentRun {
  id: string
  agent_name: string
  input_data?: Record<string, unknown> | null
  output_data?: Record<string, unknown> | null
  status: string
  execution_time_ms: number
  created_at: string
}

export interface TicketTimeline {
  ticket_id: string
  ticket_number: string
  agent_runs: AgentRun[]
  messages: TicketMessage[]
}

export interface KnowledgeDocument {
  id: string
  title: string
  filename: string
  file_size_bytes: number
  total_chunks: number
  status: string
  created_at: string
  updated_at: string
}

export interface KnowledgeSearchResult {
  chunk_id: string
  document_id: string
  document_title: string
  content: string
  similarity_score: number
  metadata_json?: Record<string, unknown> | null
}

export interface AdminAnalytics {
  overview: {
    total_tickets: number
    open_tickets: number
    in_progress: number
    escalated: number
    waiting_customer: number
    resolved: number
    needs_human_approval: number
    total_knowledge_documents: number
    total_agent_runs: number
  }
  breakdown: {
    by_category: Record<string, number>
    by_priority: Record<string, number>
  }
}
