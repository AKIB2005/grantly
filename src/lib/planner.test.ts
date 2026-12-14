import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE } from '../data'
import type { App } from '../store'
import { buildCalendarIcs } from './ics'
import { buildPlannerQueue } from './planner'

describe('application planner priorities and calendar integration', () => {
  const now = new Date('2026-11-10T10:00:00Z')

  it('prioritizes imminent personal targets and open verified deadlines while keeping dates separate', () => {
    const apps: App[] = [
      {
        id: SAMPLE[0].id, // deadline 2026-11-10 + ? Let's check: day(9) from Nov 1 = 2026-11-10
        status: 'preparing',
        notes: '',
        docs: [],
        personalDeadline: '2026-11-12',
        tasks: [{ id: 't1', title: 'Get principal signature', dueDate: '2026-11-11', done: false }],
      },
      {
        id: SAMPLE[2].id, // later deadline
        status: 'saved',
        notes: '',
        docs: [],
      },
    ]

    const { tasks, calendarEvents } = buildPlannerQueue(apps, SAMPLE, {}, now)
    expect(tasks[0].appId).toBe(SAMPLE[0].id)
    expect(tasks[0].priority).toBe('urgent')

    const verifiedEvents = calendarEvents.filter((e) => e.kind === 'verified')
    const personalEvents = calendarEvents.filter((e) => e.kind === 'personal')
    expect(verifiedEvents.some((e) => e.summary.includes('[Official deadline]'))).toBe(true)
    expect(personalEvents.some((e) => e.summary.includes('[Personal plan]'))).toBe(true)

    const ics = buildCalendarIcs(calendarEvents, now)
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('[Personal plan]')
    expect(ics).toContain('[Official deadline]')
  })

  it('excludes closed official deadlines and flags unknown availability for verification', () => {
    const closedSample = { ...SAMPLE[0], id: 'closed-1', deadline: '2026-11-01' }
    const apps: App[] = [
      { id: closedSample.id, status: 'preparing', notes: '', docs: [] },
      { id: REAL[0].id, status: 'saved', notes: '', docs: [] },
    ]

    const { tasks, calendarEvents } = buildPlannerQueue(
      apps,
      [closedSample, REAL[0]],
      {},
      now,
    )
    expect(calendarEvents.some((e) => e.uid.includes('closed-1'))).toBe(false)
    expect(
      tasks.some((t) => t.appId === REAL[0].id && t.kind === 'verify'),
    ).toBe(true)
  })
})
