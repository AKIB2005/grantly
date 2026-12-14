import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE } from '../data'
import type { App, DocReadinessEntry } from '../store'
import { getAppDocSummary, summarizeDocumentReadiness } from './documents'

describe('document readiness centre', () => {
  it('shares reusable readiness states and supports per-application not-applicable overrides', () => {
    const apps: App[] = [
      {
        id: SAMPLE[0].id,
        status: 'preparing',
        notes: '',
        docs: [],
        docOverrides: { 'Income certificate': 'not-applicable' },
      },
      {
        id: SAMPLE[1].id,
        status: 'saved',
        notes: '',
        docs: [],
      },
    ]
    const readiness: Record<string, DocReadinessEntry> = {
      'Aadhaar card': { status: 'ready' },
      'Income certificate': { status: 'pending' },
    }

    const app0Summary = getAppDocSummary(apps[0], SAMPLE[0], readiness)
    expect(app0Summary.items.find((i) => i.name === 'Aadhaar card')?.status).toBe('ready')
    expect(app0Summary.items.find((i) => i.name === 'Income certificate')?.status).toBe('not-applicable')
    expect(app0Summary.missing).not.toContain('Income certificate')
    expect(app0Summary.missing).toContain('Latest marksheet')

    const centre = summarizeDocumentReadiness(apps, SAMPLE, readiness)
    const marksheetRow = centre.rows.find((r) => r.name === 'Latest marksheet')
    expect(marksheetRow?.missingFor).toHaveLength(2)
  })

  it('ignores withdrawn applications and reports unverified document lists honestly', () => {
    const apps: App[] = [
      { id: SAMPLE[0].id, status: 'withdrawn', notes: '', docs: [] },
      { id: REAL[0].id, status: 'saved', notes: '', docs: [] },
    ]
    const centre = summarizeDocumentReadiness(apps, [...REAL, ...SAMPLE], {})
    expect(centre.missingAcrossApps).toEqual([])
    expect(centre.unverifiedApps.map((s) => s.id)).toContain(REAL[0].id)
  })
})
