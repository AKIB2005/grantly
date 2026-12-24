const DAY = 86_400_000
import type { Sch } from '../data'

function indiaDay(date: Date) {
  return Math.floor((date.getTime() + 330 * 60_000) / DAY)
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed)) return false
  return new Date(parsed).toISOString().slice(0, 10) === value
}

export function daysUntil(deadline: string | null, now = new Date()): number {
  if (!deadline || !isValidIsoDate(deadline)) return Number.POSITIVE_INFINITY
  const [year, month, day] = deadline.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / DAY) - indiaDay(now)
}

export function isClosed(deadline: string | null, now = new Date()): boolean {
  return daysUntil(deadline, now) < 0
}

export function formatShortDate(date: string): string {
  if (!isValidIsoDate(date)) return date
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** True when the documented window has elapsed, without asserting the next cycle. */
export function verifiedWindowExpired(s: Sch, now = new Date()): boolean {
  return !!s.deadline && isClosed(s.deadline, now)
}

export function applicationStatus(s: Sch, now = new Date()): 'open' | 'closed' | 'upcoming' | 'unknown' {
  if (s.isSample) return s.deadline ? (verifiedWindowExpired(s, now) ? 'closed' : 'open') : 'unknown'
  if (s.applicationStatus === 'closed') return 'closed'
  if (s.applicationStatus === 'unknown' || !s.applicationStatus) return 'unknown'
  if (s.opensOn && daysUntil(s.opensOn, now) > 0) return 'upcoming'
  if (verifiedWindowExpired(s, now)) return 'unknown'
  if (s.applicationStatus === 'upcoming') return 'unknown'
  return s.applicationStatus
}
