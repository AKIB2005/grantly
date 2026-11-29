import { describe, expect, it } from 'vitest'
import { recoverState } from './store'

describe('stored data recovery', () => {
  it('retains legacy profile and tracker records including unavailable IDs', () => {
    const app = { id: 'old-id', status: 'applying', notes: 'Keep me', docs: ['Income'] }
    const recovered = recoverState({ profile: { level: 'Undergraduate', income: 0, pct: 75 }, apps: [app] })
    expect(recovered.apps).toEqual([app])
    expect(recovered.profile).toMatchObject({ level: 'Undergraduate', income: 0, pct: 75 })
  })
  it('handles invalid saved values without using them for matching', () => {
    expect(recoverState({ profile: { income: -2, pct: 101 }, apps: null }).profile).toMatchObject({ income: null, pct: null })
    expect(recoverState(null).apps).toEqual([])
  })
})
