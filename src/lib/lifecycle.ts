export type Status =
  | 'saved'
  | 'preparing'
  | 'ready'
  | 'submitted'
  | 'decision_pending'
  | 'awarded'
  | 'unsuccessful'
  | 'withdrawn'

export const STATUSES: readonly Status[] = [
  'saved',
  'preparing',
  'ready',
  'submitted',
  'decision_pending',
  'awarded',
  'unsuccessful',
  'withdrawn',
] as const

export const ACTIVE_STATUSES: readonly Status[] = [
  'saved',
  'preparing',
  'ready',
  'submitted',
  'decision_pending',
] as const

export const OUTCOME_STATUSES: readonly Status[] = [
  'awarded',
  'unsuccessful',
  'withdrawn',
] as const

export const STATUS_LABEL: Record<Status, string> = {
  saved: 'Saved',
  preparing: 'Preparing',
  ready: 'Ready',
  submitted: 'Submitted',
  decision_pending: 'Decision pending',
  awarded: 'Awarded',
  unsuccessful: 'Unsuccessful',
  withdrawn: 'Withdrawn',
}

export const STATUS_DESCRIPTION: Record<Status, string> = {
  saved: 'Bookmarked to review requirements and planning dates.',
  preparing: 'Gathering documents and drafting responses.',
  ready: 'Required checks and preparation complete; ready to submit.',
  submitted: 'Application sent; save acknowledgement and watch deadlines.',
  decision_pending: 'Waiting for provider review or shortlist results.',
  awarded: 'Confirmed award; track disbursement and renewals.',
  unsuccessful: 'Not selected in this cycle.',
  withdrawn: 'Stopped pursuing this application.',
}

const LEGACY_STATUS_MAP: Record<string, Status> = {
  applying: 'preparing',
  result: 'decision_pending',
}

/** Normalizes both current and legacy (v1/v2) tracker statuses without data loss. */
export function normalizeStatus(raw: unknown): Status | null {
  if (typeof raw !== 'string') return null
  if ((STATUSES as readonly string[]).includes(raw)) return raw as Status
  return LEGACY_STATUS_MAP[raw] ?? null
}

export function isActiveStatus(status: Status): boolean {
  return (ACTIVE_STATUSES as readonly string[]).includes(status)
}

export function isPreSubmitStatus(status: Status): boolean {
  return status === 'saved' || status === 'preparing' || status === 'ready'
}

export function isOutcomeStatus(status: Status): boolean {
  return (OUTCOME_STATUSES as readonly string[]).includes(status)
}

const TRANSITIONS: Record<Status, readonly Status[]> = {
  saved: ['preparing', 'withdrawn'],
  preparing: ['saved', 'ready', 'withdrawn'],
  ready: ['preparing', 'submitted', 'withdrawn'],
  submitted: ['ready', 'decision_pending', 'withdrawn'],
  decision_pending: ['submitted', 'awarded', 'unsuccessful', 'withdrawn'],
  awarded: ['decision_pending'],
  unsuccessful: ['decision_pending', 'saved'],
  withdrawn: ['saved', 'preparing'],
}

export function getAvailableTransitions(status: Status): readonly Status[] {
  return TRANSITIONS[status]
}

export function getPrimaryNextStatus(status: Status): Status | null {
  switch (status) {
    case 'saved':
      return 'preparing'
    case 'preparing':
      return 'ready'
    case 'ready':
      return 'submitted'
    case 'submitted':
      return 'decision_pending'
    case 'decision_pending':
      return 'awarded'
    default:
      return null
  }
}

export function getLifecycleProgress(args: {
  status: Status
  docsReady: number
  docsTotal: number
  tasksDone: number
  tasksTotal: number
}): { percent: number; summary: string } {
  const { status, docsReady, docsTotal, tasksDone, tasksTotal } = args
  if (status === 'awarded') return { percent: 100, summary: 'Award confirmed' }
  if (status === 'unsuccessful') return { percent: 100, summary: 'Cycle complete (not selected)' }
  if (status === 'withdrawn') return { percent: 0, summary: 'Withdrawn' }
  if (status === 'decision_pending') return { percent: 90, summary: 'Awaiting decision' }
  if (status === 'submitted') return { percent: 80, summary: 'Submitted' }

  const stageBase = status === 'saved' ? 15 : status === 'preparing' ? 35 : 65
  const docWeight = docsTotal > 0 ? Math.round((docsReady / docsTotal) * 20) : 0
  const taskWeight = tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 10) : 0
  const percent = Math.min(75, stageBase + docWeight + taskWeight)
  const docPart = docsTotal > 0 ? `${docsReady}/${docsTotal} docs ready` : 'docs unverified'
  return { percent, summary: `${STATUS_LABEL[status]} · ${docPart}` }
}
