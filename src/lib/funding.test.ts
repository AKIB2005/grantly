import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE } from '../data'
import type { App } from '../store'
import { calculateFundingOverview } from './funding'

describe('funding overview calculations', () => {
  it('separates confirmed awards from potential benefits and tracks unknown amounts honestly', () => {
    const apps: App[] = [
      { id: SAMPLE[0].id, status: 'awarded', notes: '', docs: [], awardedAmount: 45000 },
      { id: SAMPLE[1].id, status: 'preparing', notes: '', docs: [] }, // UG/PG Engineering 75000 (overlaps UG with SAMPLE[0] only on levels; awarded blocks conflict? Same provider? No, different providers, both UG!)
      { id: REAL[3].id, status: 'saved', notes: '', docs: [] }, // unknown amount
      { id: SAMPLE[2].id, status: 'withdrawn', notes: '', docs: [] }, // withdrawn excluded
    ]

    const overview = calculateFundingOverview(apps, [...REAL, ...SAMPLE], 150000)
    expect(overview.confirmedTotal).toBe(45000)
    expect(overview.potentialUnknownItems.map((i) => i.id)).toContain(REAL[3].id)
    expect(overview.confirmedGap).toBe(105000)
  })

  it('prevents double-counting mutually incompatible scholarships', () => {
    const a = { ...SAMPLE[0], id: 'inc-a', amount: 50000, levels: ['Undergraduate'], states: ['All'] }
    const b = { ...SAMPLE[1], id: 'inc-b', amount: 80000, levels: ['PhD'], states: ['All'] }
    const c = { ...SAMPLE[2], id: 'inc-c', amount: 30000, levels: ['Undergraduate'], states: ['All'] }
    const apps: App[] = [
      { id: 'inc-a', status: 'saved', notes: '', docs: [], exclusiveGroup: 'central' },
      { id: 'inc-b', status: 'preparing', notes: '', docs: [] }, // incompatible with inc-a AND inc-c (disjoint levels)
      { id: 'inc-c', status: 'ready', notes: '', docs: [], exclusiveGroup: 'central' }, // conflicts with inc-a via group
    ]

    const overview = calculateFundingOverview(apps, [a, b, c], 100000)
    expect(overview.potentialRawTotal).toBe(160000)
    // Best non-conflicting choice: either inc-b alone (80,000) OR inc-a alone (50,000) -> 80,000!
    expect(overview.potentialCombinableTotal).toBe(80000)
    expect(overview.excludedOverlapAmount).toBe(80000)
    expect(overview.conflicts.length).toBeGreaterThan(0)
    expect(overview.projectedGap).toBe(20000)
  })
  it('excludes merged records from potential but preserves historical awards', () => {
    const legacy = { ...REAL.find(s => s.lifecycle === 'merged')!, amount: 1000 }
    const overview = calculateFundingOverview([
      { id: legacy.id, status: 'saved', notes: '', docs: [] },
    ], [legacy])
    expect(overview.potentialRawTotal).toBe(0)
    expect(overview.potentialUnknownItems).toEqual([])
    const historical = calculateFundingOverview([
      { id: legacy.id, status: 'awarded', notes: '', docs: [], awardedAmount: 500 },
    ], [legacy])
    expect(historical.confirmedTotal).toBe(500)
  })

})
