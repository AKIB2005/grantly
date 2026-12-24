import { describe, expect, it } from 'vitest'
import { recoverState } from './store'
import { SAMPLE } from './data'
import { match } from './match'
import { categoryEligibility } from './lib/category'

describe('stored data recovery', () => {
  it('retains legacy profile and tracker records including unavailable IDs and maps legacy statuses safely', () => {
    const legacyApps = [
      { id: 'old-id', status: 'applying', notes: 'Keep me', docs: ['Income'] },
      { id: 'old-res', status: 'result', notes: 'Waiting', docs: [] },
    ]
    const recovered = recoverState({
      profile: { level: 'Undergraduate', income: 0, pct: 75 },
      apps: legacyApps,
    })
    expect(recovered.apps).toEqual([
      { id: 'old-id', status: 'preparing', notes: 'Keep me', docs: ['Income'] },
      { id: 'old-res', status: 'decision_pending', notes: 'Waiting', docs: [] },
    ])
    expect(recovered.docReadiness['Income']?.status).toBe('ready')
    expect(recovered.profile).toMatchObject({
      level: 'Undergraduate',
      income: 0,
      pct: 75,
    })
  })

  it('handles invalid saved values without using them for matching', () => {
    expect(
      recoverState({ profile: { income: -2, pct: 101 }, apps: null }).profile,
    ).toMatchObject({ income: null, pct: null })
    expect(recoverState(null).apps).toEqual([])
    expect(recoverState({ annualExpense: -50 }).annualExpense).toBeNull()
  })
  it('migrates legacy EWS and minority profile values without losing saved records', () => {
    const apps = [{ id: '1', status: 'saved', notes: 'keep', docs: [] }]
    const ews = recoverState({ profile: { cat: 'EWS' }, apps })
    expect(ews.profile).toMatchObject({ cat: '', ews: true })
    expect(categoryEligibility(SAMPLE[5], ews.profile)).toBe(true)
    expect(ews.apps[0].id).toBe('1')
    const minority = recoverState({ profile: { cat: 'Minority' }, apps })
    expect(minority.profile).toMatchObject({ cat: '', minority: true })
    expect(match(SAMPLE[9], minority.profile).checks).toContainEqual({ label: 'Minority eligibility', status: 'met' })
  })

  it('keeps absent or explicitly unknown independent attributes unknown', () => {
    const missing = recoverState({ profile: { cat: 'General' } }).profile
    expect(categoryEligibility(SAMPLE[5], missing)).toBeNull()
    expect(match(SAMPLE[9], missing).checks).toContainEqual({ label: 'Minority eligibility', status: 'unknown' })
    const explicitUnknown = recoverState({ profile: { cat: 'EWS', ews: null, disability: null } }).profile
    expect(explicitUnknown).toMatchObject({ cat: '', ews: null, disability: null })
    expect(categoryEligibility(SAMPLE[5], explicitUnknown)).toBeNull()
    const disability = { ...SAMPLE[0], disabilityRequired: true }
    expect(match(disability, explicitUnknown).checks).toContainEqual({ label: 'Disability eligibility', status: 'unknown' })
  })

})
