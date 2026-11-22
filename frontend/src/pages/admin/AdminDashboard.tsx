import React, { useState, useEffect } from 'react'
import { api } from '../../services/api'
import type { KnowledgeDocument, KnowledgeSearchResult, AdminAnalytics } from '../../services/api'
import { Sidebar } from '../../components/Sidebar'
import { 
  Upload, 
  Trash2, 
  Search, 
  BarChart3, 
  RefreshCw,
  FileText,
  Database,
  CheckCircle2,
  AlertCircle,
  Layers
} from 'lucide-react'

export const AdminDashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'knowledge' | 'analytics'>('knowledge')

  // Knowledge base state
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [docTitle, setDocTitle] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  // Search sandbox state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<KnowledgeSearchResult[]>([])
  const [searching, setSearching] = useState(false)

  // Analytics state
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null)
  const [loadingAnalytics, setLoadingAnalytics] = useState(false)

  const fetchDocuments = async () => {
    try {
      const res = await api.get<KnowledgeDocument[]>('/knowledge')
      setDocuments(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingDocs(false)
    }
  }

  const fetchAnalytics = async () => {
    setLoadingAnalytics(true)
    try {
      const res = await api.get<AdminAnalytics>('/admin/analytics')
      setAnalytics(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoadingAnalytics(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
    fetchAnalytics()
  }, [])

  const handleRefresh = async () => {
    setRefreshing(true)
    await Promise.all([fetchDocuments(), fetchAnalytics()])
    setTimeout(() => setRefreshing(false), 400)
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedFile) return
    setUploading(true)
    setUploadError(null)

    const formData = new FormData()
    formData.append('file', selectedFile)
    if (docTitle.trim()) {
      formData.append('title', docTitle.trim())
    }

    try {
      await api.post('/knowledge/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setSelectedFile(null)
      setDocTitle('')
      await fetchDocuments()
      await fetchAnalytics()
    } catch (err: any) {
      setUploadError(err?.response?.data?.detail || 'Failed to upload and vectorize document.')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (docId: string) => {
    if (!confirm('Are you sure you want to delete this document and all its embedded vector chunks in pgvector?')) return
    try {
      await api.delete(`/knowledge/${docId}`)
      await fetchDocuments()
      await fetchAnalytics()
    } catch {
      alert('Failed to delete document')
    }
  }

  const handleTestSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setSearching(true)
    try {
      const res = await api.post<KnowledgeSearchResult[]>('/knowledge/search', {
        query: searchQuery.trim(),
        top_k: 4
      })
      setSearchResults(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="flex h-screen bg-[#08090a] text-zinc-100 overflow-hidden font-sans antialiased selection:bg-zinc-700 selection:text-white">
      <Sidebar />

      {/* Main Container */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#0c0d0e]">
        {/* Header */}
        <header className="h-14 px-6 border-b border-zinc-800/80 flex items-center justify-between bg-[#090a0c] shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-100">Enterprise Admin Hub</h2>
            
            {/* Nav Tabs */}
            <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium">
              <button
                onClick={() => setActiveTab('knowledge')}
                className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'knowledge' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Knowledge Base (pgvector)</span>
              </button>
              <button
                onClick={() => { setActiveTab('analytics'); fetchAnalytics() }}
                className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'analytics' 
                    ? 'bg-zinc-800 text-zinc-100 shadow-subtle font-semibold' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Platform Analytics</span>
              </button>
            </div>
          </div>

          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-all cursor-pointer"
            title="Refresh Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-zinc-200' : ''}`} />
          </button>
        </header>

        {/* Tab 1: Knowledge Base */}
        {activeTab === 'knowledge' && (
          <div className="flex-1 overflow-y-auto p-8 max-w-6xl w-full mx-auto space-y-8">
            {/* Ingestion Card */}
            <div className="p-6 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
              <div className="flex items-start justify-between mb-5">
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-400" />
                    <span>Ingest Policy, SLA or FAQ Document (PDF)</span>
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    PyMuPDF extracts text, splits it with overlap, and Sentence-Transformers generates 384-dimensional dense vectors stored in PostgreSQL <code className="font-mono text-zinc-300">pgvector</code>.
                  </p>
                </div>
                <div className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 font-mono text-[10px] text-zinc-400">
                  Model: all-MiniLM-L6-v2
                </div>
              </div>

              {uploadError && (
                <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-950/40 border border-rose-900/50 text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Document Title</label>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. Return & Exchange Policy 2026"
                    className="w-full px-3 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">PDF File</label>
                  <input
                    type="file"
                    accept=".pdf"
                    required
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full px-3 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-300 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-semibold file:bg-zinc-800 file:text-zinc-200 hover:file:bg-zinc-700 cursor-pointer font-sans"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="w-full py-2 px-4 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold tracking-tight transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer shadow-subtle active:scale-[0.98]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Extracting & Embedding...' : 'Ingest to pgvector'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Ingested Documents Table */}
            <div className="rounded-xl border border-zinc-800/80 bg-[#0f1012] overflow-hidden shadow-card">
              <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/40">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-zinc-400" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 font-mono">
                    Ingested Knowledge Documents ({documents.length})
                  </h3>
                </div>
              </div>

              {loadingDocs ? (
                <div className="p-8 text-center text-xs text-zinc-500 font-mono">Loading document catalog...</div>
              ) : documents.length === 0 ? (
                <div className="p-10 text-center text-xs text-zinc-500 flex flex-col items-center">
                  <FileText className="w-8 h-8 text-zinc-600 mb-2" />
                  <span className="font-medium text-zinc-400">No knowledge documents uploaded yet</span>
                  <p className="text-[11px] text-zinc-500 mt-1 max-w-sm">
                    Upload your company's refund policy or technical FAQ above to ground Agent 4 in verified citations.
                  </p>
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-950/80 border-b border-zinc-800 text-zinc-400 font-mono text-[11px]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Title & Filename</th>
                      <th className="py-2.5 px-4 font-medium">Size</th>
                      <th className="py-2.5 px-4 font-medium">Vector Chunks</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/40 font-sans">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-zinc-900/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-zinc-200">{doc.title}</div>
                          <div className="text-[10px] text-zinc-500 font-mono">{doc.filename}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-400 text-[11px]">
                          {(doc.file_size_bytes / 1024).toFixed(1)} KB
                        </td>
                        <td className="py-3 px-4 font-mono text-zinc-300 font-medium">
                          {doc.total_chunks} chunks
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/40 text-emerald-300 border border-emerald-900/50">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                            <span>{doc.status}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDelete(doc.id)}
                            className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                            title="Delete document and vector chunks"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Semantic Vector Search Sandbox */}
            <div className="p-6 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
              <div className="mb-4">
                <h3 className="text-sm font-semibold tracking-tight text-zinc-100 flex items-center gap-2">
                  <Search className="w-4 h-4 text-indigo-400" />
                  <span>Semantic Vector Search Sandbox</span>
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Test Agent 3's pgvector cosine similarity retrieval (<code className="font-mono text-zinc-300">&lt;=&gt;</code>) in real-time.
                </p>
              </div>

              <form onSubmit={handleTestSearch} className="flex gap-2 mb-4">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. What is the deadline to request a refund?"
                  className="flex-1 px-3.5 py-2 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-500 transition-all font-sans"
                />
                <button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-semibold tracking-tight transition-all border border-zinc-700 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-subtle active:scale-[0.98]"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{searching ? 'Querying...' : 'Test Search'}</span>
                </button>
              </form>

              {searchResults.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider font-semibold">
                    Top Retrieved Chunks ({searchResults.length})
                  </div>
                  {searchResults.map((res, i) => (
                    <div key={i} className="p-3.5 rounded-lg border border-zinc-800/80 bg-zinc-950/80 text-xs shadow-xs">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-zinc-200">
                          {res.document_title} {res.metadata_json?.page ? `(Page ${res.metadata_json.page})` : ''}
                        </span>
                        <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-indigo-950/40 text-indigo-300 border border-indigo-900/50 font-bold">
                          Cosine Similarity: {(res.similarity_score * 100).toFixed(1)}%
                        </span>
                      </div>
                      <p className="text-zinc-300 leading-relaxed font-sans">{res.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Platform Analytics */}
        {activeTab === 'analytics' && (
          <div className="flex-1 overflow-y-auto p-8 max-w-6xl w-full mx-auto space-y-6">
            {loadingAnalytics || !analytics ? (
              <div className="p-12 text-center text-xs text-zinc-500 font-mono">Loading metrics...</div>
            ) : (
              <>
                {/* Metrics Overview Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider">Total Tickets</span>
                    <div className="text-2xl font-bold tracking-tight text-zinc-100 mt-1 font-mono">
                      {analytics.overview.total_tickets}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 block">Inbound volume</span>
                  </div>

                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider">Needs Human Review</span>
                    <div className="text-2xl font-bold tracking-tight text-amber-300 mt-1 font-mono">
                      {analytics.overview.needs_human_approval}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 block">Agent 5 guardrails held</span>
                  </div>

                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider">Escalated Rate</span>
                    <div className="text-2xl font-bold tracking-tight text-rose-300 mt-1 font-mono">
                      {analytics.overview.total_tickets > 0 
                        ? `${((analytics.overview.escalated / analytics.overview.total_tickets) * 100).toFixed(0)}%` 
                        : '0%'}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 block">{analytics.overview.escalated} critical/sensitive</span>
                  </div>

                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider">AI Agent Executions</span>
                    <div className="text-2xl font-bold tracking-tight text-zinc-100 mt-1 font-mono">
                      {analytics.overview.total_agent_runs}
                    </div>
                    <span className="text-[10px] text-zinc-500 mt-1 block">Multi-agent LangGraph steps</span>
                  </div>
                </div>

                {/* Categorization & Priorities Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Category Breakdown */}
                  <div className="p-5 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono mb-4">
                      Breakdown by Category
                    </h4>
                    <div className="space-y-3 text-xs">
                      {Object.entries(analytics.breakdown.by_category).length === 0 ? (
                        <div className="text-zinc-500">No categorized tickets yet.</div>
                      ) : (
                        Object.entries(analytics.breakdown.by_category).map(([cat, count]) => (
                          <div key={cat} className="space-y-1">
                            <div className="flex justify-between text-zinc-300 font-sans">
                              <span>{cat}</span>
                              <span className="font-mono text-zinc-400">{count}</span>
                            </div>
                            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-zinc-300 rounded-full transition-all duration-300"
                                style={{ width: `${(count / Math.max(1, analytics.overview.total_tickets)) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Priority Breakdown */}
                  <div className="p-5 rounded-xl border border-zinc-800/80 bg-[#0f1012] shadow-card">
                    <h4 className="text-xs font-semibold text-zinc-300 uppercase tracking-wider font-mono mb-4">
                      Breakdown by Priority
                    </h4>
                    <div className="space-y-3 text-xs">
                      {Object.entries(analytics.breakdown.by_priority).length === 0 ? (
                        <div className="text-zinc-500">No ticket priority data.</div>
                      ) : (
                        Object.entries(analytics.breakdown.by_priority).map(([p, count]) => (
                          <div key={p} className="space-y-1">
                            <div className="flex justify-between text-zinc-300 capitalize font-sans">
                              <span>{p}</span>
                              <span className="font-mono text-zinc-400">{count}</span>
                            </div>
                            <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  p === 'critical' ? 'bg-rose-400' : p === 'high' ? 'bg-amber-400' : 'bg-blue-400'
                                }`}
                                style={{ width: `${(count / Math.max(1, analytics.overview.total_tickets)) * 100}%` }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
