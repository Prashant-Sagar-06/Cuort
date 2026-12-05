import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { StatusBadge, PriorityBadge, SentimentBadge } from './Badge'
import type { TicketPriority, TicketStatus } from '../services/api'

describe('StatusBadge', () => {
  it('renders "Open" status correctly', () => {
    render(<StatusBadge status="open" />)
    expect(screen.getByText('Open')).toBeInTheDocument()
  })

  it('renders "In Progress" status correctly', () => {
    render(<StatusBadge status="in_progress" />)
    expect(screen.getByText('In Progress')).toBeInTheDocument()
  })

  it('renders "Escalated" status correctly', () => {
    render(<StatusBadge status="escalated" />)
    expect(screen.getByText('Escalated')).toBeInTheDocument()
  })

  it('renders "Waiting" status correctly', () => {
    render(<StatusBadge status="waiting_customer" />)
    expect(screen.getByText('Waiting')).toBeInTheDocument()
  })

  it('renders "Resolved" status correctly', () => {
    render(<StatusBadge status="resolved" />)
    expect(screen.getByText('Resolved')).toBeInTheDocument()
  })

  it('renders "Closed" status correctly', () => {
    render(<StatusBadge status="closed" />)
    expect(screen.getByText('Closed')).toBeInTheDocument()
  })

  it('defaults to "Open" for unknown status', () => {
    render(<StatusBadge status={'unknown' as TicketStatus} />)
    expect(screen.getByText('Open')).toBeInTheDocument()
  })
})

describe('PriorityBadge', () => {
  it('renders "CRITICAL" priority correctly', () => {
    render(<PriorityBadge priority="critical" />)
    expect(screen.getByText('CRITICAL')).toBeInTheDocument()
  })

  it('renders "HIGH" priority correctly', () => {
    render(<PriorityBadge priority="high" />)
    expect(screen.getByText('HIGH')).toBeInTheDocument()
  })

  it('renders "MEDIUM" priority correctly', () => {
    render(<PriorityBadge priority="medium" />)
    expect(screen.getByText('MEDIUM')).toBeInTheDocument()
  })

  it('renders "LOW" priority correctly', () => {
    render(<PriorityBadge priority="low" />)
    expect(screen.getByText('LOW')).toBeInTheDocument()
  })

  it('defaults to "LOW" for unknown priority', () => {
    render(<PriorityBadge priority={'unknown' as TicketPriority} />)
    expect(screen.getByText('LOW')).toBeInTheDocument()
  })
})

describe('SentimentBadge', () => {
  it('renders positive sentiment with Smile icon', () => {
    render(<SentimentBadge sentiment="Positive" />)
    expect(screen.getByText('Positive')).toBeInTheDocument()
  })

  it('renders negative sentiment with Frown icon', () => {
    render(<SentimentBadge sentiment="Angry" />)
    expect(screen.getByText('Angry')).toBeInTheDocument()
  })

  it('renders neutral sentiment with Meh icon', () => {
    render(<SentimentBadge sentiment="Neutral" />)
    expect(screen.getByText('Neutral')).toBeInTheDocument()
  })

  it('returns null when sentiment is undefined', () => {
    const { container } = render(<SentimentBadge sentiment={undefined} />)
    expect(container.firstChild).toBeNull()
  })

  it('returns null when sentiment is empty string', () => {
    const { container } = render(<SentimentBadge sentiment="" />)
    expect(container.firstChild).toBeNull()
  })
})