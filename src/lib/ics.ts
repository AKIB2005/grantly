import type { Sch } from '../data'
import { isValidIsoDate } from './dates'

export type CalendarEvent = {
  uid: string
  date: string
  kind: 'verified' | 'personal' | 'renewal'
  summary: string
  description: string
  alarmDaysBefore?: number
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
const esc = (t: string) =>
  t
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n')

/** RFC 5545 asks for lines of at most 75 octets; fold longer ones. */
function fold(line: string): string {
  const out: string[] = []
  let rest = line
  while (rest.length > 74) {
    out.push(rest.slice(0, 74))
    rest = ' ' + rest.slice(74)
  }
  out.push(rest)
  return out.join('\r\n')
}

export function buildCalendarIcs(
  events: readonly CalendarEvent[],
  now = new Date(),
): string {
  const stamp = `${ymd(now)}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Grantly//Scholarship deadlines//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const ev of events) {
    if (!isValidIsoDate(ev.date)) continue
    const start = new Date(`${ev.date}T00:00:00Z`)
    const end = new Date(start.getTime() + 864e5)
    const alarmDays = ev.alarmDaysBefore ?? 3
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(start)}`,
      `DTEND;VALUE=DATE:${ymd(end)}`,
      `SUMMARY:${esc(ev.summary)}`,
      `DESCRIPTION:${esc(ev.description)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${esc(`${ev.summary} in ${alarmDays} day${alarmDays === 1 ? '' : 's'}`)}`,
      `TRIGGER:-P${alarmDays}D`,
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function buildIcs(items: Sch[], now = new Date()): string {
  const events: CalendarEvent[] = items
    .filter((item): item is Sch & { deadline: string } => Boolean(item.deadline))
    .map((s) => ({
      uid: `grantly-${s.id}-${s.deadline}@grantly.app`,
      date: s.deadline,
      kind: 'verified',
      summary: `Deadline: ${s.name}`,
      description: `${s.provider}. Documents: ${s.docs.join(', ')}.`,
      alarmDaysBefore: 3,
    }))
  return buildCalendarIcs(events, now)
}

function triggerDownload(icsText: string, filename: string): void {
  const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadIcs(items: Sch[]): void {
  triggerDownload(buildIcs(items), 'grantly-deadlines.ics')
}

export function downloadCalendarIcs(events: readonly CalendarEvent[]): void {
  triggerDownload(buildCalendarIcs(events), 'grantly-planner-deadlines.ics')
}
