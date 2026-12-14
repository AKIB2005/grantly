import type { Sch } from '../data'
import type { App, DocReadinessEntry } from '../store'
import { applicationStatus, daysUntil, isClosed, isValidIsoDate } from './dates'
import { getAppDocSummary } from './documents'
import type { CalendarEvent } from './ics'
import { isPreSubmitStatus } from './lifecycle'

export type PlannerPriority = 'urgent' | 'high' | 'medium' | 'low'
export type PlannerDateKind = 'verified' | 'personal' | 'renewal' | 'none'

export type PlannerTaskItem = {
  id: string
  appId: string
  scholarship: Sch
  title: string
  detail: string
  kind:
    | 'deadline'
    | 'personal-target'
    | 'documents'
    | 'verify'
    | 'renewal'
    | 'custom'
    | 'submit'
  priority: PlannerPriority
  score: number
  date: string | null
  dateKind: PlannerDateKind
  daysAway: number | null
  done: boolean
  customTaskId?: string
}

function priorityFromDays(days: number | null, base: number): { priority: PlannerPriority; score: number } {
  let score = base
  if (days !== null) {
    if (days <= 0) score = Math.max(score, 98)
    else if (days <= 3) score = Math.max(score, 94)
    else if (days <= 7) score = Math.max(score, 88)
    else if (days <= 14) score = Math.max(score, 76)
    else if (days <= 30) score = Math.max(score, 58)
  }
  const priority: PlannerPriority =
    score >= 85 ? 'urgent' : score >= 70 ? 'high' : score >= 45 ? 'medium' : 'low'
  return { priority, score }
}

export function buildPlannerQueue(
  apps: readonly App[],
  catalog: readonly Sch[],
  docReadiness: Record<string, DocReadinessEntry>,
  now = new Date(),
): { tasks: PlannerTaskItem[]; calendarEvents: CalendarEvent[] } {
  const byId = new Map(catalog.map((s) => [s.id, s]))
  const tasks: PlannerTaskItem[] = []
  const calendarEvents: CalendarEvent[] = []

  for (const app of apps) {
    const s = byId.get(app.id)
    if (!s) continue
    const availability = applicationStatus(s, now)
    const preSubmit = isPreSubmitStatus(app.status)
    const verifiedClosed = Boolean(s.deadline && isClosed(s.deadline, now))

    // Verified official deadline (never mixed with personal planning date, never exported if closed)
    if (preSubmit && s.deadline && !verifiedClosed && isValidIsoDate(s.deadline)) {
      const daysAway = daysUntil(s.deadline, now)
      const { priority, score } = priorityFromDays(daysAway, 45)
      tasks.push({
        id: `verified-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Official deadline: ${s.name}`,
        detail: `${s.provider} · Confirm portal timing before submission.`,
        kind: 'deadline',
        priority,
        score,
        date: s.deadline,
        dateKind: 'verified',
        daysAway,
        done: false,
      })
      calendarEvents.push({
        uid: `grantly-verified-${s.id}-${s.deadline}@grantly.app`,
        date: s.deadline,
        kind: 'verified',
        summary: `[Official deadline] ${s.name}`,
        description: `${s.provider}. Status: ${app.status}. Documents: ${s.docs.join(', ') || 'Verify on official page'}.`,
        alarmDaysBefore: 3,
      })
    }

    // Personal planning date (stored separately from verified deadline)
    if (
      preSubmit &&
      app.personalDeadline &&
      isValidIsoDate(app.personalDeadline)
    ) {
      const daysAway = daysUntil(app.personalDeadline, now)
      const { priority, score } = priorityFromDays(daysAway, 52)
      tasks.push({
        id: `personal-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Personal target: ${s.name}`,
        detail:
          daysAway < 0
            ? 'Personal target date passed — reschedule or update stage.'
            : 'Your personal milestone (separate from official closing date).',
        kind: 'personal-target',
        priority,
        score,
        date: app.personalDeadline,
        dateKind: 'personal',
        daysAway,
        done: false,
      })
      calendarEvents.push({
        uid: `grantly-personal-${s.id}-${app.personalDeadline}@grantly.app`,
        date: app.personalDeadline,
        kind: 'personal',
        summary: `[Personal plan] ${s.name}`,
        description: `Personal planning target for ${s.name}. Stage: ${app.status}.`,
        alarmDaysBefore: 1,
      })
    }

    // Never treat unknown availability as verified open
    if (
      preSubmit &&
      !s.isSample &&
      (availability === 'unknown' || s.eligibilityComplete === false)
    ) {
      tasks.push({
        id: `verify-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Verify availability & rules: ${s.name}`,
        detail:
          availability === 'unknown'
            ? 'Current application window is unverified. Check the official site before planning.'
            : 'Some provider eligibility rules cannot be checked automatically.',
        kind: 'verify',
        priority: 'high',
        score: 72,
        date: null,
        dateKind: 'none',
        daysAway: null,
        done: false,
      })
    }

    // Document readiness blockers
    const docSummary = getAppDocSummary(app, s, docReadiness)
    if (preSubmit && docSummary.missing.length > 0 && !verifiedClosed) {
      const refDate =
        app.personalDeadline && isValidIsoDate(app.personalDeadline)
          ? app.personalDeadline
          : s.deadline && !verifiedClosed
            ? s.deadline
            : null
      const daysAway = refDate ? daysUntil(refDate, now) : null
      const { priority, score } = priorityFromDays(daysAway, 68)
      tasks.push({
        id: `docs-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Gather ${docSummary.missing.length} pending document${docSummary.missing.length === 1 ? '' : 's'}: ${s.name}`,
        detail: `Missing: ${docSummary.missing.join(', ')}`,
        kind: 'documents',
        priority,
        score,
        date: refDate,
        dateKind: refDate === app.personalDeadline && refDate ? 'personal' : refDate ? 'verified' : 'none',
        daysAway,
        done: false,
      })
    }

    // Ready-to-submit prompt
    if (app.status === 'ready' && docSummary.missing.length === 0 && !verifiedClosed) {
      const refDate =
        s.deadline && !verifiedClosed
          ? s.deadline
          : app.personalDeadline && isValidIsoDate(app.personalDeadline)
            ? app.personalDeadline
            : null
      const daysAway = refDate ? daysUntil(refDate, now) : null
      const { priority, score } = priorityFromDays(daysAway, 80)
      tasks.push({
        id: `submit-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Submit application: ${s.name}`,
        detail: 'Marked Ready and required documents are marked ready or not applicable.',
        kind: 'submit',
        priority,
        score,
        date: refDate,
        dateKind: refDate === s.deadline && refDate ? 'verified' : refDate ? 'personal' : 'none',
        daysAway,
        done: false,
      })
    }

    // Renewal tracking
    if (
      (app.status === 'submitted' ||
        app.status === 'decision_pending' ||
        app.status === 'awarded') &&
      app.renewalDate &&
      isValidIsoDate(app.renewalDate)
    ) {
      const daysAway = daysUntil(app.renewalDate, now)
      const { priority, score } = priorityFromDays(daysAway, 40)
      tasks.push({
        id: `renewal-${s.id}`,
        appId: s.id,
        scholarship: s,
        title: `Renewal check: ${s.name}`,
        detail: app.renewalNotes || 'Review renewal criteria and academic requirements.',
        kind: 'renewal',
        priority,
        score,
        date: app.renewalDate,
        dateKind: 'renewal',
        daysAway,
        done: false,
      })
      calendarEvents.push({
        uid: `grantly-renewal-${s.id}-${app.renewalDate}@grantly.app`,
        date: app.renewalDate,
        kind: 'renewal',
        summary: `[Renewal check] ${s.name}`,
        description: app.renewalNotes || `Renewal review for ${s.name}.`,
        alarmDaysBefore: 7,
      })
    }

    // Custom personal checklist tasks
    if (app.status !== 'withdrawn' && app.status !== 'unsuccessful') {
      for (const task of app.tasks ?? []) {
        const hasValidDate = Boolean(task.dueDate && isValidIsoDate(task.dueDate))
        const daysAway = hasValidDate ? daysUntil(task.dueDate!, now) : null
        const { priority, score } = task.done
          ? { priority: 'low' as const, score: 5 }
          : priorityFromDays(daysAway, 60)
        tasks.push({
          id: `custom-${s.id}-${task.id}`,
          appId: s.id,
          scholarship: s,
          title: task.title,
          detail: `${s.name} · Custom task`,
          kind: 'custom',
          priority,
          score,
          date: hasValidDate ? task.dueDate : null,
          dateKind: hasValidDate ? 'personal' : 'none',
          daysAway,
          done: task.done,
          customTaskId: task.id,
        })
      }
    }
  }

  tasks.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      b.score - a.score ||
      (a.daysAway ?? Number.POSITIVE_INFINITY) -
        (b.daysAway ?? Number.POSITIVE_INFINITY) ||
      a.id.localeCompare(b.id),
  )

  return { tasks, calendarEvents }
}
