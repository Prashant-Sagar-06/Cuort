import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  CircleHelp,
  ListChecks,
  Menu,
  MessageSquareText,
  ShieldCheck,
  X
} from 'lucide-react'

const pageMeta = (title: string, description: string) => {
  document.title = title
  let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!descriptionTag) {
    descriptionTag = document.createElement('meta')
    descriptionTag.name = 'description'
    document.head.append(descriptionTag)
  }
  descriptionTag.content = description
}

const PublicHeader: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#090a0c]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400" onClick={closeMenu}>
          <img src="/cuort.png" alt="" className="h-8 w-8 object-contain" />
          <span className="text-sm font-semibold tracking-tight text-zinc-100">Cuort</span>
        </Link>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md border border-zinc-700 p-2 text-zinc-300 hover:bg-zinc-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 md:hidden"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          <a href="/#features" className="text-sm text-zinc-400 hover:text-zinc-100">Features</a>
          <a href="/#workflow" className="text-sm text-zinc-400 hover:text-zinc-100">How it helps</a>
          <a href="/#faq" className="text-sm text-zinc-400 hover:text-zinc-100">FAQs</a>
          <Link to="/contact" className="text-sm text-zinc-400 hover:text-zinc-100">Contact</Link>
          <Link to="/login" className="text-sm text-zinc-300 hover:text-white">Log in</Link>
          <Link to="/login" className="inline-flex items-center gap-2 rounded-md bg-zinc-100 px-3.5 py-2 text-sm font-medium text-zinc-950 hover:bg-white">
            Get started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </nav>
      </div>

      {menuOpen && (
        <nav className="border-t border-zinc-800 bg-[#090a0c] px-4 py-3 md:hidden" aria-label="Mobile navigation">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            <a href="/#features" onClick={closeMenu} className="rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800">Features</a>
            <a href="/#workflow" onClick={closeMenu} className="rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800">How it helps</a>
            <a href="/#faq" onClick={closeMenu} className="rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800">FAQs</a>
            <Link to="/contact" onClick={closeMenu} className="rounded px-3 py-2.5 text-sm text-zinc-300 hover:bg-zinc-800">Contact</Link>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-zinc-800 pt-3">
              <Link to="/login" onClick={closeMenu} className="rounded-md border border-zinc-700 px-3 py-2.5 text-center text-sm text-zinc-200">Log in</Link>
              <Link to="/login" onClick={closeMenu} className="rounded-md bg-zinc-100 px-3 py-2.5 text-center text-sm font-medium text-zinc-950">Get started</Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

const PublicFooter: React.FC = () => (
  <footer className="border-t border-zinc-800/80 bg-[#090a0c]">
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1fr_auto] lg:px-8">
      <div className="max-w-md">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <img src="/cuort.png" alt="" className="h-7 w-7 object-contain" />
          <span className="text-sm font-semibold text-zinc-100">Cuort</span>
        </Link>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          A shared workspace for customer requests, support conversations, and AI-assisted response handling.
        </p>
      </div>
      <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-zinc-400" aria-label="Footer navigation">
        <Link to="/#features" className="hover:text-zinc-100">Features</Link>
        <Link to="/contact" className="hover:text-zinc-100">Contact</Link>
        <Link to="/privacy" className="hover:text-zinc-100">Privacy</Link>
        <Link to="/terms" className="hover:text-zinc-100">Terms</Link>
        <Link to="/cookies" className="hover:text-zinc-100">Cookies</Link>
      </nav>
      <p className="border-t border-zinc-800 pt-5 text-xs text-zinc-500 md:col-span-2">
        © {new Date().getFullYear()} Cuort. All rights reserved.
      </p>
    </div>
  </footer>
)

const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-[#08090a] text-zinc-100">
    <PublicHeader />
    {children}
    <PublicFooter />
  </div>
)

const WorkspacePreview: React.FC = () => (
  <div className="overflow-hidden rounded-xl border border-zinc-700/80 bg-[#0d0f12] shadow-card" aria-label="Illustrative Cuort workspace preview">
    <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
      <span className="h-2 w-2 rounded-full bg-zinc-600" />
      <span className="h-2 w-2 rounded-full bg-zinc-600" />
      <span className="h-2 w-2 rounded-full bg-zinc-600" />
      <span className="ml-2 truncate text-[11px] text-zinc-500">Cuort support workspace</span>
    </div>
    <div className="grid min-h-[300px] sm:grid-cols-[150px_1fr]">
      <div className="hidden border-r border-zinc-800 p-3 sm:block">
        <div className="mb-5 flex items-center gap-2">
          <img src="/cuort.png" alt="" className="h-6 w-6 object-contain" />
          <span className="text-xs font-semibold">Cuort Desk</span>
        </div>
        <div className="space-y-1 text-[11px]">
          <p className="rounded-md bg-zinc-800 px-2.5 py-2 text-zinc-200">Triage queue</p>
          <p className="px-2.5 py-2 text-zinc-500">Knowledge base</p>
          <p className="px-2.5 py-2 text-zinc-500">Analytics</p>
        </div>
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
          <span className="truncate text-xs font-medium text-zinc-200">Support inbox</span>
          <span className="shrink-0 rounded-full border border-zinc-700 px-2 py-1 text-[10px] text-zinc-400">Workspace preview</span>
        </div>
        <div className="grid flex-1 sm:grid-cols-[minmax(100px,0.8fr)_1.2fr]">
          <div className="border-b border-zinc-800 p-4 sm:border-b-0 sm:border-r">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Requests</p>
            <div className="mt-4 rounded-lg border border-dashed border-zinc-800 p-4 text-center">
              <MessageSquareText className="mx-auto h-5 w-5 text-zinc-600" />
              <p className="mt-2 text-xs font-medium text-zinc-300">One shared queue</p>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">Find requests by status, priority, or search.</p>
            </div>
          </div>
          <div className="p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Response workflow</p>
            <div className="mt-4 space-y-3">
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <ListChecks className="h-4 w-4 text-violet-300" /> Ticket context
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-zinc-500">Conversation, status, and priority stay together.</p>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" /> Human review when needed
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-zinc-500">Teams can review and approve AI-assisted replies.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
)

export const HomePage: React.FC = () => {
  useEffect(() => {
    pageMeta(
      'Cuort — Customer Support Workspace',
      'Manage customer requests, support conversations, and AI-assisted replies in one shared workspace.'
    )
  }, [])

  return (
    <PublicLayout>
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.95fr_1.05fr] lg:px-8 lg:py-28">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              Customer support, with a clearer workflow
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight text-zinc-50 sm:text-5xl">
              Every customer request deserves a thoughtful response.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-zinc-400">
              Cuort brings requests, conversations, and support-team decisions together—so customers can follow progress and teams can respond with the right context.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className="inline-flex items-center justify-center gap-2 rounded-md bg-zinc-100 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="inline-flex items-center justify-center rounded-md border border-zinc-700 px-5 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400">
                Explore the workspace
              </a>
            </div>
            <p className="mt-4 text-xs leading-5 text-zinc-500">Create a customer account or log in to your existing workspace.</p>
          </div>
          <WorkspacePreview />
        </section>

        <section id="features" className="scroll-mt-20 border-y border-zinc-800/80 bg-[#0b0c0e]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">The support workspace</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-100">Less context switching. More useful conversations.</h2>
              <p className="mt-4 text-sm leading-6 text-zinc-400">A single workflow keeps customers informed and gives support teams the context to make sound decisions.</p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: MessageSquareText,
                  title: 'Customer requests',
                  text: 'Customers can submit an issue, track its status, and continue the conversation from their portal.'
                },
                {
                  icon: ListChecks,
                  title: 'Team triage',
                  text: 'Support teams can search and filter the ticket queue, review details, and assign requests.'
                },
                {
                  icon: BookOpen,
                  title: 'Knowledge-assisted replies',
                  text: 'Agents can use uploaded policy documents as context for AI-generated reply suggestions.'
                },
                {
                  icon: ChartNoAxesColumn,
                  title: 'Operational visibility',
                  text: 'Support agents and administrators can review ticket and knowledge-base analytics.'
                }
              ].map(({ icon: Icon, title, text }) => (
                <article key={title} className="rounded-xl border border-zinc-800 bg-[#0e1012] p-5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-violet-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-zinc-100">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-400">{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">How it helps</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">A clearer path from question to resolution.</h2>
              <p className="mt-4 text-sm leading-6 text-zinc-400">Cuort brings each role into the same support process without hiding the human decisions behind it.</p>
            </div>
            <div className="divide-y divide-zinc-800 rounded-xl border border-zinc-800 bg-[#0d0f11] px-5">
              {[
                ['01', 'Customers explain the issue', 'Submit a support request and follow its status and conversation.'],
                ['02', 'Teams review the full context', 'Support agents use the ticket queue, filters, and conversation history to prioritize work.'],
                ['03', 'AI assists with grounded drafts', 'The system can reference uploaded knowledge; sensitive or uncertain cases are routed for human review.'],
                ['04', 'Administrators monitor the operation', 'Review support analytics and maintain the knowledge documents used by the team.']
              ].map(([number, title, text]) => (
                <div key={number} className="grid gap-3 py-5 sm:grid-cols-[38px_1fr]">
                  <span className="font-mono text-xs text-violet-300">{number}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-zinc-400">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-t border-zinc-800/80 bg-[#0b0c0e]">
          <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="flex items-center gap-3">
              <CircleHelp className="h-5 w-5 text-violet-300" />
              <h2 className="text-2xl font-semibold tracking-tight">Frequently asked questions</h2>
            </div>
            <div className="mt-8 divide-y divide-zinc-800">
              <details className="group py-5">
                <summary className="cursor-pointer list-none pr-6 text-sm font-medium text-zinc-200 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
                  Who is Cuort for?
                </summary>
                <p className="mt-3 text-sm leading-6 text-zinc-400">Cuort provides a customer portal, a support-agent workspace, and an administrator view for teams handling customer requests.</p>
              </details>
              <details className="group py-5">
                <summary className="cursor-pointer list-none pr-6 text-sm font-medium text-zinc-200 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
                  What happens after a customer submits a request?
                </summary>
                <p className="mt-3 text-sm leading-6 text-zinc-400">The request becomes a ticket. The support workflow can classify it, search uploaded knowledge documents, and prepare a reply or route it for human review.</p>
              </details>
              <details className="group py-5">
                <summary className="cursor-pointer list-none pr-6 text-sm font-medium text-zinc-200 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
                  Does Cuort automatically send every AI-generated reply?
                </summary>
                <p className="mt-3 text-sm leading-6 text-zinc-400">No. Every AI-generated reply remains an unapproved draft until a support agent reviews the evidence, edits if needed, and approves it for sending.</p>
              </details>
              <details className="group py-5">
                <summary className="cursor-pointer list-none pr-6 text-sm font-medium text-zinc-200 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">
                  How can I get started?
                </summary>
                <p className="mt-3 text-sm leading-6 text-zinc-400">Log in or create a customer account to open a support request. Support and administrator accounts are provisioned by a trusted operator.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-5 rounded-xl border border-zinc-800 bg-[#0e1012] p-6 sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Make the next support request easier to handle.</h2>
              <p className="mt-2 text-sm text-zinc-400">Start in the Cuort workspace or sign in to continue.</p>
            </div>
            <Link to="/login" className="inline-flex shrink-0 items-center gap-2 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-white">
              Open Cuort <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>
    </PublicLayout>
  )
}

type TrustPageKind = 'privacy' | 'terms' | 'contact' | 'cookies'

const trustPageContent: Record<Exclude<TrustPageKind, 'contact'>, { title: string; description: string; sections: Array<[string, string]> }> = {
  privacy: {
    title: 'Privacy information',
    description: 'What the Cuort application stores and processes, based on the current codebase.',
    sections: [
      ['Account information', 'Cuort stores an account email address, full name, role, and an Argon2 password hash. Passwords are not stored as plain text.'],
      ['Support requests', 'Ticket subjects, descriptions, messages, statuses, assignment details, and AI workflow records are stored in the configured PostgreSQL database. The application stores uploaded knowledge-document metadata, extracted text chunks, and their embeddings.'],
      ['AI processing', 'Ticket content and retrieved knowledge passages are sent to the configured Groq model for complaint analysis and response drafting. Embeddings are generated by the configured Sentence Transformers model in the backend. The operator must confirm the provider terms, region, and retention controls that apply to their deployment.'],
      ['Browser storage', 'Browser sessions use an HttpOnly, SameSite cookie. The frontend does not read or store the access token in local storage.'],
      ['Retention and requests', 'The operator has identified a 30-day retention target, but the scope is not yet defined and the application does not automatically delete records. Confirm which data it covers and implement verified deletion and privacy-request procedures before publishing a final policy.'],
      ['Operator details to confirm', 'The legal entity, operating jurisdiction, privacy contact, data-hosting region, and applicable user rights are not specified in the repository. These details must be supplied by the operator.']
    ]
  },
  terms: {
    title: 'Terms of use',
    description: 'A preliminary summary of how the current Cuort workspace is intended to be used.',
    sections: [
      ['Draft status', 'This page is an informational draft, not a complete or legally reviewed agreement. The operator must add the contracting entity, governing jurisdiction, service terms, and effective date before relying on it.'],
      ['Accounts and roles', 'Use only an account assigned to you. Public registration creates customer accounts; support-agent and administrator access must be provisioned by an authorized operator.'],
      ['Support content', 'Submit information needed to resolve a request. Do not submit passwords, payment-card details, or other authentication secrets in a ticket.'],
      ['AI-assisted responses', 'Cuort may process request text and knowledge documents to assist support workflows. AI output can be incomplete or incorrect. Sensitive or uncertain responses should be reviewed by a human before they are sent.'],
      ['Operator decisions required', 'The repository does not define service availability commitments, account suspension terms, fees, dispute procedures, or governing law. The operator must decide and document these terms.']
    ]
  },
  cookies: {
    title: 'Cookie policy',
    description: 'How Cuort uses essential session cookies to authenticate users and protect accounts.',
    sections: [
      ['Essential session cookies', 'Cuort uses a single first-party cookie named cuort_access_token to maintain secure user sessions. This cookie is marked HttpOnly, SameSite=Strict, and Secure in production environments to protect against session interception and cross-site request forgery.'],
      ['No tracking or advertising cookies', 'Cuort does not employ third-party advertising, retargeting, analytics pixels, or social media tracking cookies.'],
      ['Managing cookies in your browser', 'Because the session cookie is strictly necessary for account authentication and authorized API access, disabling cookies in your browser will prevent signing in to the Cuort customer or agent portals.'],
      ['Operator confirmation required', 'If the operator connects external analytics or third-party web services to this deployment, this policy must be updated to enumerate those services.']
    ]
  }
}

export const TrustPage: React.FC<{ page: TrustPageKind }> = ({ page }) => {
  useEffect(() => {
    if (page === 'contact') {
      pageMeta('Contact Cuort', 'Contact the Cuort support team by opening a request in the workspace.')
    } else {
      const content = trustPageContent[page]
      pageMeta(`${content.title} — Cuort`, content.description)
    }
  }, [page])

  return (
    <PublicLayout>
      <main className="mx-auto min-h-[65vh] max-w-4xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
        {page === 'contact' ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Contact</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">Get help from the Cuort workspace.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
              The project does not publish an email address or phone number. Sign in or create a customer account to submit and track a support request.
            </p>
            <Link to="/login" className="mt-7 inline-flex items-center gap-2 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-white">
              Go to sign in <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        ) : (
          <PolicyPageContent page={page} />
        )}
      </main>
    </PublicLayout>
  )
}

const PolicyPageContent: React.FC<{ page: Exclude<TrustPageKind, 'contact'> }> = ({ page }) => {
  const content = trustPageContent[page]
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">Trust & transparency</p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{content.title}</h1>
      <p className="mt-4 text-sm leading-6 text-zinc-400">{content.description}</p>
      <div className="mt-8 flex gap-3 rounded-lg border border-amber-900/50 bg-amber-950/20 p-4 text-sm leading-6 text-amber-100">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>This draft reflects the current repository only. Operator and legal review is required before publication as a binding policy.</p>
      </div>
      <div className="mt-8 divide-y divide-zinc-800">
        {content.sections.map(([heading, text]) => (
          <section key={heading} className="py-5">
            <h2 className="text-sm font-semibold text-zinc-100">{heading}</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">{text}</p>
          </section>
        ))}
      </div>
    </>
  )
}

export const NotFoundPage: React.FC = () => {
  useEffect(() => {
    pageMeta('Page not found — Cuort', 'The requested page could not be found.')
  }, [])

  return (
    <PublicLayout>
      <main className="flex min-h-[65vh] flex-col items-center justify-center px-4 py-16 text-center">
        <p className="font-mono text-sm text-violet-300">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">This page isn’t here.</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-zinc-400">The address may be incorrect, or the page may have moved.</p>
        <Link to="/" className="mt-7 inline-flex items-center gap-2 rounded-md bg-zinc-100 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-white">
          Return home <ArrowRight className="h-4 w-4" />
        </Link>
      </main>
    </PublicLayout>
  )
}
