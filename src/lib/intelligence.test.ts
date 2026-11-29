import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE } from '../data'
import { emptyProfile } from '../match'
import { analyse, rankOpportunities, relevantCompleteness, simulate } from './intelligence'

describe('scholarship intelligence', () => {
  const student = { ...emptyProfile, level: 'Undergraduate', field: 'Science', pct: 80 }
  it('distinguishes failed, missing and unsupported requirements', () => {
    expect(analyse(SAMPLE[0], { ...student, pct: 50 }).status).toBe('not-eligible')
    expect(analyse(SAMPLE[0], { ...student, pct: null }).status).toBe('missing-profile')
    expect(analyse({ ...SAMPLE[0], eligibilityComplete: false }, student).status).toBe('incomplete-rules')
    expect(analyse(REAL[1], { ...student, level: 'Postgraduate' }).status).toBe('incomplete-rules')
  })
  it('labels missing, academic, fixed and provider gaps without asking for inaccurate information', () => {
    expect(analyse(SAMPLE[0], { ...student, pct: null }).gaps.some(g => g.kind === 'missing')).toBe(true)
    expect(analyse(SAMPLE[0], { ...student, pct: 50 }).gaps.some(g => g.kind === 'academic')).toBe(true)
    expect(analyse(SAMPLE[0], { ...student, level: 'PhD' }).gaps.some(g => g.kind === 'restriction')).toBe(true)
    expect(analyse(REAL[1], { ...student, level: 'Postgraduate' }).gaps.some(g => g.kind === 'provider')).toBe(true)
  })
  it('ranks eligibility before availability and funding, with stable ties and unknown availability', () => {
    const eligible = { ...SAMPLE[0], id: 'a', amount: 1, deadline: null, isSample: false, applicationStatus: 'unknown' as const }
    const failed = { ...eligible, id: 'b', amount: 999999, minPct: 90, applicationStatus: 'open' as const }
    const ranked = rankOpportunities([failed, eligible], student, new Date('2026-11-29T12:00:00Z'))
    expect(ranked.map(r => r.s.id)).toEqual(['a', 'b'])
    expect(ranked[0].availability).toBe('unknown')
    expect(rankOpportunities([{...eligible, id:'z'}, eligible], student).map(r => r.s.id)).toEqual(['a', 'z'])
  })
  it('simulates without changing the saved profile and counts relevant fields only', () => {
    const before = { ...student, pct: 50 }
    const result = simulate(SAMPLE[0], before, { pct: 85, level: 'Undergraduate' })
    expect(result.current.status).toBe('not-eligible')
    expect(result.hypothetical.status).toBe('eligible')
    expect(result.changed.length).toBeGreaterThan(0)
    expect(before.pct).toBe(50)
    expect(relevantCompleteness([SAMPLE[0]], {...student, pct: null})).toMatchObject({filled: 2, total: 3, missing: ['pct']})
  })
})
