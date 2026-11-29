import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { emptyProfile, type Profile } from './match'
export type Status = 'saved' | 'applying' | 'submitted' | 'result'
export const STATUSES: Status[] = ['saved', 'applying', 'submitted', 'result']
export type App = { id: string; status: Status; notes: string; docs: string[] }
type St = {
  profile: Profile
  setProfile: (p: Partial<Profile>) => void
  apps: App[]
  add: (id: string) => void
  remove: (id: string) => void
  restore: (a: App) => void
  move: (id: string, s: Status) => void
  note: (id: string, n: string) => void
  toggleDoc: (id: string, d: string) => void
  reset: () => void
}
const upd = (a: App[], id: string, f: (x: App) => App) =>
  a.map((x) => (x.id === id ? f(x) : x))
export function recoverState(value: unknown) {
  const state = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const raw = state.profile && typeof state.profile === 'object' ? state.profile as Record<string, unknown> : {}
  const profile = { ...emptyProfile }
  for (const key of ['name', 'level', 'field', 'cat', 'state'] as const)
    if (typeof raw[key] === 'string') profile[key] = raw[key]
  if (raw.gender === 'f' || raw.gender === 'm') profile.gender = raw.gender
  if (typeof raw.income === 'number' && Number.isFinite(raw.income) && raw.income >= 0) profile.income = raw.income
  if (typeof raw.pct === 'number' && Number.isFinite(raw.pct) && raw.pct >= 0 && raw.pct <= 100) profile.pct = raw.pct
  const apps = Array.isArray(state.apps) ? state.apps.filter((a): a is App =>
    !!a && typeof a === 'object' && typeof a.id === 'string' &&
    STATUSES.includes(a.status) && typeof a.notes === 'string' &&
    Array.isArray(a.docs) && a.docs.every((d: unknown) => typeof d === 'string')) : []
  return { profile, apps }
}
const storageWarning = () => {
  storageHasError = true
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('grantly-storage-error'))
}
export let storageHasError = false
let protectUnreadableStorage = false
export const useApp = create<St>()(
  persist(
    (set) => ({
      profile: emptyProfile,
      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      apps: [],
      add: (id) =>
        set((s) =>
          s.apps.some((a) => a.id === id)
            ? s
            : {
                apps: [...s.apps, { id, status: 'saved', notes: '', docs: [] }],
              },
        ),
      remove: (id) => set((s) => ({ apps: s.apps.filter((a) => a.id !== id) })),
      restore: (a) =>
        set((s) =>
          s.apps.some((x) => x.id === a.id) ? s : { apps: [...s.apps, a] },
        ),
      move: (id, status) =>
        set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, status })) })),
      note: (id, notes) =>
        set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, notes })) })),
      toggleDoc: (id, d) =>
        set((s) => ({
          apps: upd(s.apps, id, (a) => ({
            ...a,
            docs: a.docs.includes(d)
              ? a.docs.filter((x) => x !== d)
              : [...a.docs, d],
          })),
        })),
      reset: () => set({ profile: emptyProfile, apps: [] }),
    }),
    {
      name: 'grantly-v1',
      version: 2,
      storage: createJSONStorage(() => ({
        getItem: (name) => {
          try {
            const value = localStorage.getItem(name)
            if (value) {
              const parsed = JSON.parse(value)
              const state = parsed?.state
              const recovered = recoverState(state)
              const badProfile = state?.profile && typeof state.profile === 'object' && Object.entries(state.profile).some(([key, val]) => key in emptyProfile && recovered.profile[key as keyof Profile] !== val)
              if (!state || typeof state !== 'object' || badProfile || (state.apps !== undefined && (!Array.isArray(state.apps) || recovered.apps.length !== state.apps.length)) || (state.profile !== undefined && (!state.profile || typeof state.profile !== 'object'))) {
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
        setItem: (name, value) => { if (protectUnreadableStorage) { storageWarning(); return } try { localStorage.setItem(name, value) } catch { storageWarning() } },
        removeItem: (name) => { try { localStorage.removeItem(name) } catch { storageWarning() } },
      })),
      migrate: (persisted) => {
        return recoverState(persisted)
      },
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
