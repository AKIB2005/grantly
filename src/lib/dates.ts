const DAY = 86_400_000
import type { Sch } from '../data'

function localMidnight(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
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
  const target = new Date(year, month - 1, day)
  return Math.round((localMidnight(target) - localMidnight(now)) / DAY)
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

export function applicationStatus(s: Sch, now = new Date()): 'open' | 'closed' | 'upcoming' | 'unknown' {
  if (s.deadline && isClosed(s.deadline, now)) return 'closed'
  if (s.opensOn && daysUntil(s.opensOn, now) > 0) return 'upcoming'
  if (s.isSample) return s.deadline ? 'open' : 'unknown'
  return s.applicationStatus ?? 'unknown'
}
