import { describe, expect, it } from 'vitest'
import { recoverState } from './store'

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
})
