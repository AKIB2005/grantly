import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyProfile, type Profile } from './match'
import { isValidIsoDate } from './lib/dates'
import {
  normalizeStatus,
  STATUSES,
  type Status,
} from './lib/lifecycle'

export { STATUSES, type Status }

export type DocStatus = 'ready' | 'pending' | 'not-applicable'

export type DocReadinessEntry = {
  status: DocStatus
  note?: string
  updatedAt?: string
}

export type PlannerTask = {
  id: string
  title: string
  dueDate: string | null
  done: boolean
}

export type App = {
  id: string
  status: Status
  notes: string
  docs: string[]
  personalDeadline?: string | null
  tasks?: PlannerTask[]
  docOverrides?: Record<string, DocStatus>
  awardedAmount?: number | null
  renewalDate?: string | null
  renewalNotes?: string
  exclusiveGroup?: string
  updatedAt?: string
}

export type WorkspaceSnapshot = {
  profile: Profile
  apps: App[]
  docReadiness: Record<string, DocReadinessEntry>
  annualExpense: number | null
}

type St = WorkspaceSnapshot & {
  setProfile: (p: Partial<Profile>) => void
  add: (id: string) => void
  remove: (id: string) => void
  restore: (a: App) => void
  move: (id: string, s: Status) => void
  note: (id: string, n: string) => void
  toggleDoc: (id: string, d: string) => void
  setPersonalDeadline: (id: string, date: string | null) => void
  addTask: (id: string, title: string, dueDate?: string | null) => void
  toggleTask: (id: string, taskId: string) => void
  removeTask: (id: string, taskId: string) => void
  setDocReadiness: (docName: string, status: DocStatus, note?: string) => void
  setAppDocOverride: (id: string, docName: string, status: DocStatus | null) => void
  setRenewal: (id: string, renewalDate: string | null, renewalNotes?: string) => void
  setAwardedAmount: (id: string, amount: number | null) => void
  setExclusiveGroup: (id: string, group: string) => void
  setAnnualExpense: (amount: number | null) => void
  importWorkspace: (snapshot: WorkspaceSnapshot) => void
  reset: () => void
}

const DOC_STATUSES: readonly DocStatus[] = ['ready', 'pending', 'not-applicable']
const isDocStatus = (v: unknown): v is DocStatus =>
  typeof v === 'string' && (DOC_STATUSES as readonly string[]).includes(v)

const upd = (a: App[], id: string, f: (x: App) => App) =>
  a.map((x) => (x.id === id ? f(x) : x))

const nowIso = () => new Date().toISOString()

function recoverTasks(raw: unknown): PlannerTask[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: PlannerTask[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const t = item as Record<string, unknown>
    if (typeof t.id !== 'string' || !t.id.trim()) continue
    if (typeof t.title !== 'string' || !t.title.trim()) continue
    const dueDate =
      typeof t.dueDate === 'string' && isValidIsoDate(t.dueDate) ? t.dueDate : null
    out.push({
      id: t.id,
      title: t.title.slice(0, 160),
      dueDate,
      done: Boolean(t.done),
    })
  }
  return out.length ? out : []
}

function recoverDocOverrides(raw: unknown): Record<string, DocStatus> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const out: Record<string, DocStatus> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (k.trim() && isDocStatus(v)) out[k] = v
  }
  return Object.keys(out).length ? out : undefined
}

function recoverDocReadiness(
  raw: unknown,
  apps: App[],
): Record<string, DocReadinessEntry> {
  const out: Record<string, DocReadinessEntry> = {}
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [docName, entry] of Object.entries(raw)) {
      if (!docName.trim() || !entry || typeof entry !== 'object') continue
      const rec = entry as Record<string, unknown>
      if (!isDocStatus(rec.status)) continue
      out[docName] = {
        status: rec.status,
        ...(typeof rec.note === 'string' && rec.note ? { note: rec.note.slice(0, 200) } : {}),
        ...(typeof rec.updatedAt === 'string' ? { updatedAt: rec.updatedAt } : {}),
      }
    }
  }
  // Backfill legacy checked documents without overwriting explicit readiness choices.
  for (const app of apps) {
    for (const docName of app.docs) {
      if (docName.trim() && !out[docName]) {
        out[docName] = { status: 'ready' }
      }
    }
  }
  return out
}

export function recoverState(value: unknown): WorkspaceSnapshot {
  const state =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const raw =
    state.profile && typeof state.profile === 'object'
      ? (state.profile as Record<string, unknown>)
      : {}
  const profile = { ...emptyProfile }
  for (const key of ['name', 'level', 'field', 'cat', 'state'] as const)
    if (typeof raw[key] === 'string') profile[key] = raw[key]
  for (const key of ['minority', 'disability', 'ews'] as const)
    if (typeof raw[key] === 'boolean' || raw[key] === null) profile[key] = raw[key]
  // Older profiles stored these independent attributes in the category field.
  if (profile.cat === 'EWS' || profile.cat === 'Minority') {
    const key = profile.cat === 'EWS' ? 'ews' : 'minority'
    if (raw[key] === undefined) profile[key] = true
    profile.cat = ''
  }
  if (raw.gender === 'f' || raw.gender === 'm') profile.gender = raw.gender
  if (typeof raw.income === 'number' && Number.isFinite(raw.income) && raw.income >= 0)
    profile.income = raw.income
  if (
    typeof raw.pct === 'number' &&
    Number.isFinite(raw.pct) &&
    raw.pct >= 0 &&
    raw.pct <= 100
  )
    profile.pct = raw.pct

  const apps: App[] = []
  if (Array.isArray(state.apps)) {
    for (const item of state.apps) {
      if (!item || typeof item !== 'object') continue
      const a = item as Record<string, unknown>
      const status = normalizeStatus(a.status)
      if (
        typeof a.id !== 'string' ||
        !status ||
        typeof a.notes !== 'string' ||
        !Array.isArray(a.docs) ||
        !a.docs.every((d: unknown) => typeof d === 'string')
      ) {
        continue
      }
      const next: App = {
        id: a.id,
        status,
        notes: a.notes,
        docs: a.docs,
      }
      if (typeof a.personalDeadline === 'string' && isValidIsoDate(a.personalDeadline))
        next.personalDeadline = a.personalDeadline
      else if (a.personalDeadline === null) next.personalDeadline = null
      const tasks = recoverTasks(a.tasks)
      if (tasks) next.tasks = tasks
      const docOverrides = recoverDocOverrides(a.docOverrides)
      if (docOverrides) next.docOverrides = docOverrides
      if (
        typeof a.awardedAmount === 'number' &&
        Number.isFinite(a.awardedAmount) &&
        a.awardedAmount >= 0
      )
        next.awardedAmount = a.awardedAmount
      else if (a.awardedAmount === null) next.awardedAmount = null
      if (typeof a.renewalDate === 'string' && isValidIsoDate(a.renewalDate))
        next.renewalDate = a.renewalDate
      else if (a.renewalDate === null) next.renewalDate = null
      if (typeof a.renewalNotes === 'string')
        next.renewalNotes = a.renewalNotes
      if (typeof a.exclusiveGroup === 'string')
        next.exclusiveGroup = a.exclusiveGroup.slice(0, 40)
      if (typeof a.updatedAt === 'string') next.updatedAt = a.updatedAt
      apps.push(next)
    }
  }

  const docReadiness = recoverDocReadiness(state.docReadiness, apps)
  const annualExpense =
    typeof state.annualExpense === 'number' &&
    Number.isFinite(state.annualExpense) &&
    state.annualExpense >= 0
      ? state.annualExpense
      : null

  return { profile, apps, docReadiness, annualExpense }
}

const storageWarning = () => {
  storageHasError = true
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event('grantly-storage-error'))
}
export let storageHasError = false
let protectUnreadableStorage = false

export const useApp = create<St>()(
  persist(
    (set) => ({
      profile: emptyProfile,
      apps: [],
      docReadiness: {},
      annualExpense: null,
      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      add: (id) =>
        set((s) =>
          s.apps.some((a) => a.id === id)
            ? s
            : {
                apps: [
                  ...s.apps,
                  {
                    id,
                    status: 'saved',
                    notes: '',
                    docs: [],
                    updatedAt: nowIso(),
                  },
                ],
              },
        ),
      remove: (id) => set((s) => ({ apps: s.apps.filter((a) => a.id !== id) })),
      restore: (a) =>
        set((s) =>
          s.apps.some((x) => x.id === a.id) ? s : { apps: [...s.apps, a] },
        ),
      move: (id, status) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            status,
            updatedAt: nowIso(),
          })),
        })),
      note: (id, notes) =>
        set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, notes })) })),
      toggleDoc: (id, d) =>
        set((s) => {
          const app = s.apps.find((x) => x.id === id)
          if (!app) return s
          const nextReady = !app.docs.includes(d)
          const nextDocs = nextReady
            ? [...app.docs, d]
            : app.docs.filter((x) => x !== d)
          const nextStatus: DocStatus = nextReady ? 'ready' : 'pending'
          return {
            apps: upd(s.apps, id, (a) => {
              const overrides = { ...(a.docOverrides ?? {}) }
              delete overrides[d]
              return {
                ...a,
                docs: nextDocs,
                docOverrides: Object.keys(overrides).length ? overrides : undefined,
              }
            }),
            docReadiness: {
              ...s.docReadiness,
              [d]: {
                ...s.docReadiness[d],
                status: nextStatus,
                updatedAt: nowIso(),
              },
            },
          }
        }),
      setPersonalDeadline: (id, date) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            personalDeadline: date && isValidIsoDate(date) ? date : null,
            updatedAt: nowIso(),
          })),
        })),
      addTask: (id, title, dueDate = null) =>
        set((s) => {
          const clean = title.trim()
          if (!clean) return s
          const taskId = `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
          const validDue = dueDate && isValidIsoDate(dueDate) ? dueDate : null
          return {
            apps: upd(s.apps, id, (a) => ({
              ...a,
              tasks: [
                ...(a.tasks ?? []),
                { id: taskId, title: clean.slice(0, 160), dueDate: validDue, done: false },
              ],
            })),
          }
        }),
      toggleTask: (id, taskId) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            tasks: (a.tasks ?? []).map((t) =>
              t.id === taskId ? { ...t, done: !t.done } : t,
            ),
          })),
        })),
      removeTask: (id, taskId) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            tasks: (a.tasks ?? []).filter((t) => t.id !== taskId),
          })),
        })),
      setDocReadiness: (docName, status, note) =>
        set((s) => {
          const clean = docName.trim()
          if (!clean) return s
          const prev = s.docReadiness[clean]
          const nextEntry: DocReadinessEntry = {
            status,
            note: note !== undefined ? note.slice(0, 200) : prev?.note,
            updatedAt: nowIso(),
          }
          return {
            docReadiness: {
              ...s.docReadiness,
              [clean]: nextEntry,
            },
            apps: s.apps.map((a) => {
              const hasDoc = a.docs.includes(clean)
              if (status === 'ready' && !hasDoc)
                return { ...a, docs: [...a.docs, clean] }
              if (status !== 'ready' && hasDoc)
                return { ...a, docs: a.docs.filter((d) => d !== clean) }
              return a
            }),
          }
        }),
      setAppDocOverride: (id, docName, status) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => {
            const nextOverrides = { ...(a.docOverrides ?? {}) }
            if (status === null) delete nextOverrides[docName]
            else nextOverrides[docName] = status
            const nextDocs =
              status === 'ready'
                ? a.docs.includes(docName)
                  ? a.docs
                  : [...a.docs, docName]
                : status === 'pending' || status === 'not-applicable'
                  ? a.docs.filter((d) => d !== docName)
                  : a.docs
            return {
              ...a,
              docs: nextDocs,
              docOverrides: Object.keys(nextOverrides).length
                ? nextOverrides
                : undefined,
            }
          }),
        })),
      setRenewal: (id, renewalDate, renewalNotes) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            renewalDate:
              renewalDate && isValidIsoDate(renewalDate) ? renewalDate : null,
            ...(renewalNotes !== undefined ? { renewalNotes } : {}),
            updatedAt: nowIso(),
          })),
        })),
      setAwardedAmount: (id, amount) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            awardedAmount:
              amount !== null && Number.isFinite(amount) && amount >= 0
                ? amount
                : null,
            updatedAt: nowIso(),
          })),
        })),
      setExclusiveGroup: (id, group) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            exclusiveGroup: group.trim().slice(0, 40) || undefined,
            updatedAt: nowIso(),
          })),
        })),
      setAnnualExpense: (amount) =>
        set({
          annualExpense:
            amount !== null && Number.isFinite(amount) && amount >= 0
              ? amount
              : null,
        }),
      importWorkspace: (snapshot) => {
        protectUnreadableStorage = false
        set({
          profile: snapshot.profile,
          apps: snapshot.apps,
          docReadiness: snapshot.docReadiness,
          annualExpense: snapshot.annualExpense,
        })
      },
      reset: () => {
        protectUnreadableStorage = false
        set({
          profile: emptyProfile,
          apps: [],
          docReadiness: {},
          annualExpense: null,
        })
      },
    }),
    {
      name: 'grantly-v1',
      version: 3,
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            const value = localStorage.getItem(name)
            if (value) {
              const parsed = JSON.parse(value)
              const state = parsed?.state
              const recovered = recoverState(state)
              const badProfile =
                state?.profile &&
                typeof state.profile === 'object' &&
                Object.entries(state.profile).some(
                  ([key, val]) =>
                    key in emptyProfile &&
                    recovered.profile[key as keyof Profile] !== val,
                )
              if (
                !state ||
                typeof state !== 'object' ||
                badProfile ||
                (state.apps !== undefined &&
                  (!Array.isArray(state.apps) ||
                    recovered.apps.length !== state.apps.length)) ||
                (state.profile !== undefined &&
                  (!state.profile || typeof state.profile !== 'object'))
              ) {
                protectUnreadableStorage = true
                storageWarning()
              }
            }
            return value
          } catch {
            protectUnreadableStorage = true
            storageWarning()
            return null
          }
        },
        setItem: (name, value) => {
          if (protectUnreadableStorage) {
            storageWarning()
            return
          }
          try {
            localStorage.setItem(name, value)
          } catch {
            storageWarning()
          }
        },
        removeItem: (name) => {
          try {
            localStorage.removeItem(name)
          } catch {
            storageWarning()
          }
        },
      })),
      migrate: (persisted) => recoverState(persisted),
      merge: (persisted, current) => ({ ...current, ...recoverState(persisted) }),
    },
  ),
)

export const DEMO_PROFILE: Profile = {
  name: 'Aarav Sharma',
  level: 'Undergraduate',
  field: 'Engineering',
  cat: 'Minority',
  gender: 'm',
  state: 'Maharashtra',
  income: 420000,
  pct: 82,
}
