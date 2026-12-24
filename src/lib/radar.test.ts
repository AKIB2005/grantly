import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE } from '../data'
import { emptyProfile } from '../match'
import { buildOpportunityRadar } from './radar'

describe('opportunity radar', () => {
  it('never classifies unknown application availability as verified open', () => {
    const profile = {
      ...emptyProfile,
      level: 'Postgraduate',
      field: 'Science',
      gender: 'f' as const,
      state: 'Maharashtra',
    }
    const radar = buildOpportunityRadar(REAL, profile, new Date('2026-11-29T12:00:00Z'))
    expect(radar.verifiedReady).toEqual([])
    expect(radar.needsVerification.length).toBeGreaterThan(0)
    expect(radar.verifiedReady.every((entry) => entry.availability === 'open')).toBe(true)
    expect(radar.needsVerification.some((entry) => entry.availability === 'unknown')).toBe(true)
  })

  it('excludes closed scholarships from recommendations', () => {
    const closedSample = { ...SAMPLE[0], id: 'closed-sample', deadline: '2026-10-01' }
    const openSample = { ...SAMPLE[0], id: 'open-sample', deadline: '2026-12-20' }
    const profile = {
      ...emptyProfile,
      level: 'Undergraduate',
      field: 'Science',
      pct: 90,
    }
    const radar = buildOpportunityRadar(
      [closedSample, openSample],
      profile,
      new Date('2026-11-29T12:00:00Z'),
    )
    expect(radar.excludedClosedCount).toBe(1)
    expect(radar.verifiedReady.map((e) => e.s.id)).toEqual(['open-sample'])
  })
  it('excludes merged programmes from recommendations', () => {
    const legacy = REAL.find(s => s.lifecycle === 'merged')!
    const radar = buildOpportunityRadar([legacy], emptyProfile)
    expect([...radar.verifiedReady, ...radar.needsVerification, ...radar.profileGapMatches]).toEqual([])
  })

})
