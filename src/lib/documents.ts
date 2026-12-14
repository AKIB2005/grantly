import type { Sch } from '../data'
import type { App, DocReadinessEntry, DocStatus } from '../store'
import { isPreSubmitStatus } from './lifecycle'

export type AppDocItem = {
  name: string
  status: DocStatus
  overridden: boolean
}

export type AppDocSummary = {
  verified: boolean
  items: AppDocItem[]
  readyCount: number
  pendingCount: number
  naCount: number
  missing: string[]
}

export type ReusableDocRow = {
  name: string
  globalStatus: DocStatus
  note?: string
  updatedAt?: string
  neededBy: { id: string; name: string; status: DocStatus }[]
  missingFor: { id: string; name: string }[]
}

export type DocumentCentreSummary = {
  rows: ReusableDocRow[]
  totalReady: number
  totalPending: number
  totalNa: number
  missingAcrossApps: { doc: string; apps: { id: string; name: string }[] }[]
  unverifiedApps: Sch[]
}

export function resolveDocStatus(
  docName: string,
  app: App,
  docReadiness: Record<string, DocReadinessEntry>,
): { status: DocStatus; overridden: boolean } {
  const override = app.docOverrides?.[docName]
  if (override) return { status: override, overridden: true }
  const globalEntry = docReadiness[docName]
  if (globalEntry) return { status: globalEntry.status, overridden: false }
  return {
    status: app.docs.includes(docName) ? 'ready' : 'pending',
    overridden: false,
  }
}

export function getAppDocSummary(
  app: App,
  sch: Sch,
  docReadiness: Record<string, DocReadinessEntry>,
): AppDocSummary {
  const verified = Boolean(sch.isSample || sch.documentsKnown || sch.docs.length > 0)
  const items: AppDocItem[] = sch.docs.map((name) => {
    const resolved = resolveDocStatus(name, app, docReadiness)
    return { name, ...resolved }
  })
  const readyCount = items.filter((i) => i.status === 'ready').length
  const pendingCount = items.filter((i) => i.status === 'pending').length
  const naCount = items.filter((i) => i.status === 'not-applicable').length
  const missing = items.filter((i) => i.status === 'pending').map((i) => i.name)
  return { verified, items, readyCount, pendingCount, naCount, missing }
}

export function summarizeDocumentReadiness(
  apps: readonly App[],
  catalog: readonly Sch[],
  docReadiness: Record<string, DocReadinessEntry>,
): DocumentCentreSummary {
  const byId = new Map(catalog.map((s) => [s.id, s]))
  const activeApps = apps
    .filter((a) => isPreSubmitStatus(a.status))
    .map((a) => ({ a, s: byId.get(a.id) }))
    .filter((x): x is { a: App; s: Sch } => !!x.s)

  const unverifiedApps: Sch[] = []
  const map = new Map<
    string,
    {
      neededBy: { id: string; name: string; status: DocStatus }[]
      missingFor: { id: string; name: string }[]
    }
  >()

  const ensureDoc = (docName: string) => {
    if (!map.has(docName)) map.set(docName, { neededBy: [], missingFor: [] })
    return map.get(docName)!
  }

  for (const docName of Object.keys(docReadiness)) ensureDoc(docName)

  for (const { a, s } of activeApps) {
    if (!s.isSample && !s.documentsKnown && s.docs.length === 0) {
      unverifiedApps.push(s)
      continue
    }
    for (const docName of s.docs) {
      const bucket = ensureDoc(docName)
      const { status } = resolveDocStatus(docName, a, docReadiness)
      bucket.neededBy.push({ id: s.id, name: s.name, status })
      if (status === 'pending') {
        bucket.missingFor.push({ id: s.id, name: s.name })
      }
    }
  }

  const rows: ReusableDocRow[] = [...map.entries()]
    .map(([name, bucket]) => {
      const global = docReadiness[name]
      return {
        name,
        globalStatus: global?.status ?? 'pending',
        note: global?.note,
        updatedAt: global?.updatedAt,
        neededBy: bucket.neededBy,
        missingFor: bucket.missingFor,
      }
    })
    .sort(
      (a, b) =>
        b.missingFor.length - a.missingFor.length ||
        b.neededBy.length - a.neededBy.length ||
        a.name.localeCompare(b.name),
    )

  const missingAcrossApps = rows
    .filter((r) => r.missingFor.length > 0)
    .map((r) => ({ doc: r.name, apps: r.missingFor }))

  return {
    rows,
    totalReady: rows.filter((r) => r.globalStatus === 'ready').length,
    totalPending: rows.filter((r) => r.globalStatus === 'pending').length,
    totalNa: rows.filter((r) => r.globalStatus === 'not-applicable').length,
    missingAcrossApps,
    unverifiedApps,
  }
}
