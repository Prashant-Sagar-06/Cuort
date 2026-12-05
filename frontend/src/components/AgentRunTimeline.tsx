import React, { useState } from 'react'
import type { AgentRun } from '../services/api'
import { 
  Clock, 
  Cpu, 
  ChevronDown, 
  ChevronRight,
  Database,
  ShieldAlert,
  Sparkles,
  FileText
} from 'lucide-react'

interface AgentRunTimelineProps {
  runs: AgentRun[]
}

interface Citation {
  document_title?: string
  page?: number
  excerpt?: string
}

interface AgentRunOutput {
  summary?: string
  extracted_entities?: Record<string, unknown>
  category?: string
  priority?: string
  sentiment?: string
  confidence?: number
  has_relevant_evidence?: boolean
  total_matches?: number
  suggested_reply?: string
  citations?: Citation[]
  decision?: string
  target_team?: string
  reason?: string
  recommended_action?: string
  [key: string]: unknown
}

export const AgentRunTimeline: React.FC<AgentRunTimelineProps> = ({ runs }) => {
  const [expandedIndices, setExpandedIndices] = useState<Record<number, boolean>>({
    0: true,
    1: true,
    2: true,
    3: true,
    4: true
  })

  if (!runs || runs.length === 0) {
    return (
      <div className="py-12 text-center text-xs text-zinc-500 font-mono flex flex-col items-center">
        <Cpu className="w-6 h-6 text-zinc-600 mb-2" />
        <span>No agent telemetry recorded yet.</span>
      </div>
    )
  }

  const toggleExpand = (idx: number) => {
    setExpandedIndices(prev => ({ ...prev, [idx]: !prev[idx] }))
  }

  const getAgentMeta = (name: string) => {
    switch (name) {
      case 'agent_1_intake':
        return {
          title: 'Agent 1: Intake & Entity Extraction',
          desc: 'Cleans text, extracts IDs/emails, generates summary',
          icon: <Sparkles className="w-3.5 h-3.5 text-blue-400" />
        }
      case 'agent_2_classification':
        return {
          title: 'Agent 2: Classifier & Priority Engine',
          desc: 'Identifies intent, sentiment, sensitivity & priority',
          icon: <Cpu className="w-3.5 h-3.5 text-purple-400" />
        }
      case 'agent_3_knowledge_retriever':
        return {
          title: 'Agent 3: pgvector Knowledge Retriever',
          desc: 'Vector cosine search over ingested PDF policies',
          icon: <Database className="w-3.5 h-3.5 text-emerald-400" />
        }
      case 'agent_4_response_generator':
        return {
          title: 'Agent 4: Grounded Response Synthesizer',
          desc: 'Synthesizes cited answers using Groq LLM',
          icon: <FileText className="w-3.5 h-3.5 text-indigo-400" />
        }
      case 'agent_5_escalation_manager':
      case 'escalation_rules':
        return {
          title: 'Agent 5: Safety Guardrails & Routing',
          desc: 'Routes drafts for human review or urgent escalation',
          icon: <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
        }
      default:
        return {
          title: name,
          desc: 'LangGraph pipeline step',
          icon: <Cpu className="w-3.5 h-3.5 text-zinc-400" />
        }
    }
  }

  return (
    <div className="space-y-3 font-sans">
      {/* Visual Pipeline Flow Header */}
      <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800 text-[11px] text-zinc-400">
        <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-2 font-semibold">
          Execution Pipeline ({runs.length} Steps)
        </div>
        <div className="flex items-center gap-1.5 flex-wrap font-mono text-[10px]">
          {runs.map((r, i) => (
            <React.Fragment key={r.id || i}>
              <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 font-medium">
                A{i + 1}
              </span>
              {i < runs.length - 1 && <span className="text-zinc-600">→</span>}
            </React.Fragment>
          ))}
        </div>
      </div>

      {runs.map((run, idx) => {
        const out: AgentRunOutput = (run.output_data as AgentRunOutput) || {}
        const meta = getAgentMeta(run.agent_name)
        const isExpanded = !!expandedIndices[idx]

        return (
          <div
            key={run.id || idx}
            className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 hover:bg-zinc-900/60 transition-all overflow-hidden shadow-xs"
          >
            {/* Header */}
            <div
              onClick={() => toggleExpand(idx)}
              className="p-3 flex items-center justify-between cursor-pointer bg-zinc-900/30 select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <button className="text-zinc-500 hover:text-zinc-300">
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                <div className="w-6 h-6 rounded-md bg-zinc-800 border border-zinc-700/60 flex items-center justify-center shrink-0">
                  {meta.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-tight text-zinc-200 truncate">
                    {meta.title}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate font-mono">
                    {meta.desc}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-zinc-400">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-zinc-500" />
                  {run.execution_time_ms}ms
                </span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] uppercase font-semibold border ${
                  run.status === 'failed'
                    ? 'bg-rose-950/40 text-rose-300 border-rose-900/50'
                    : 'bg-emerald-950/40 text-emerald-300 border-emerald-900/50'
                }`}>
                  {run.status}
                </span>
              </div>
            </div>

            {/* Structured Insights per Agent */}
            {isExpanded && (
              <div className="p-3.5 pt-2 text-xs text-zinc-300 border-t border-zinc-800/60 space-y-2 bg-[#090a0c]/40 font-sans">
                {/* Agent 1 specifics */}
                {run.agent_name === 'agent_1_intake' && (
                  <>
                    {out.summary && (
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block mb-0.5 font-semibold">
                          Extracted Summary
                        </span>
                        <div className="text-zinc-200 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800/80 leading-relaxed text-xs">
                          {out.summary}
                        </div>
                      </div>
                    )}
                    {out.extracted_entities && Object.keys(out.extracted_entities).length > 0 && (
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block mb-1 font-semibold">
                          Identified Entities
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(out.extracted_entities).map(([k, v]) => (
                            v ? (
                              <span key={k} className="px-2 py-0.5 rounded-md bg-zinc-900 text-[10px] font-mono text-zinc-400 border border-zinc-800">
                                {k}: <span className="text-zinc-200 font-medium">{String(v)}</span>
                              </span>
                            ) : null
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* Agent 2 specifics */}
                {run.agent_name === 'agent_2_classification' && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block font-semibold">
                      Classification Results
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[10px] font-mono text-zinc-300 border border-zinc-800">
                        Category: <span className="text-zinc-100 font-semibold">{out.category}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[10px] font-mono text-zinc-300 border border-zinc-800">
                        Priority: <span className="text-amber-300 font-semibold uppercase">{out.priority}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[10px] font-mono text-zinc-300 border border-zinc-800">
                        Sentiment: <span className="text-zinc-100 font-semibold capitalize">{out.sentiment}</span>
                      </span>
                      {out.confidence && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-[10px] font-mono text-zinc-400 border border-zinc-800">
                          Confidence: <span className="text-emerald-400 font-semibold">{(out.confidence * 100).toFixed(0)}%</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Agent 3 specifics */}
                {run.agent_name === 'agent_3_knowledge_retriever' && (
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block mb-1 font-semibold">
                      pgvector RAG Retrieval
                    </span>
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80">
                      <Database className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className={out.has_relevant_evidence ? 'text-emerald-300 text-xs font-medium' : 'text-amber-300 text-xs'}>
                        {out.has_relevant_evidence 
                          ? `Found ${out.total_matches} relevant policy chunks in pgvector` 
                          : 'No relevant policy passages found'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Agent 4 specifics */}
                {run.agent_name === 'agent_4_response_generator' && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block font-semibold">
                      Grounded AI Draft
                    </span>
                    <div className="text-zinc-200 bg-zinc-950/80 p-3 rounded-lg border border-zinc-800 text-[11px] leading-relaxed italic">
                      "{out.suggested_reply}"
                    </div>
                    {out.citations && out.citations.length > 0 && (
                      <div className="text-[10px] text-zinc-400 font-mono pt-1">
                        <span className="text-zinc-500 font-medium">Knowledge Citations: </span>
                        {out.citations.map((c: Citation) => c.document_title || 'Document').join(', ')}
                      </div>
                    )}
                  </div>
                )}

                {/* Agent 5 specifics */}
                {(run.agent_name === 'agent_5_escalation_manager' || run.agent_name === 'escalation_rules') && (
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 block font-semibold">
                      Safety Guardrail Decision
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono text-[10px] px-2 py-0.5 rounded-md uppercase font-bold tracking-wider ${
                        out.decision === 'auto_send'
                          ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-900/60'
                          : out.decision === 'urgent_escalation'
                          ? 'bg-rose-950/50 text-rose-300 border border-rose-900/60'
                          : 'bg-amber-950/50 text-amber-300 border border-amber-900/60'
                      }`}>
                        {out.decision?.replace(/_/g, ' ')}
                      </span>
                      <span className="text-zinc-400 text-xs font-mono">
                        Target: <span className="text-zinc-200 font-semibold">{out.target_team || 'Tier-1 Support'}</span>
                      </span>
                    </div>
                    {out.reason && (
                      <div className="text-xs text-zinc-400">
                        <span className="text-zinc-500 font-medium">Rule Trigger: </span>{out.reason}
                      </div>
                    )}
                    {out.recommended_action && (
                      <div className="text-xs text-zinc-300 bg-zinc-950/80 p-2.5 rounded-lg border border-zinc-800">
                        <span className="text-zinc-500 font-mono text-[10px] uppercase tracking-wider block mb-0.5 font-semibold">
                          Recommended Action
                        </span>
                        {out.recommended_action}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
