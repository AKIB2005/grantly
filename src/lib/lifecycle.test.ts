import { describe, expect, it } from 'vitest'
import {
  getAvailableTransitions,
  getLifecycleProgress,
  getPrimaryNextStatus,
  normalizeStatus,
  STATUSES,
} from './lifecycle'

describe('application lifecycle transitions and normalization', () => {
  it('supports all eight required lifecycle stages and preserves legacy names', () => {
    expect(STATUSES).toEqual([
      'saved',
      'preparing',
      'ready',
      'submitted',
      'decision_pending',
      'awarded',
      'unsuccessful',
      'withdrawn',
    ])
    expect(normalizeStatus('applying')).toBe('preparing')
    expect(normalizeStatus('result')).toBe('decision_pending')
    expect(normalizeStatus('invalid-stage')).toBeNull()
  })

  it('provides valid forward transitions and accurate stage progress', () => {
    expect(getPrimaryNextStatus('saved')).toBe('preparing')
    expect(getPrimaryNextStatus('preparing')).toBe('ready')
    expect(getPrimaryNextStatus('ready')).toBe('submitted')
    expect(getPrimaryNextStatus('submitted')).toBe('decision_pending')
    expect(getPrimaryNextStatus('decision_pending')).toBe('awarded')
    expect(getPrimaryNextStatus('awarded')).toBeNull()

    expect(getAvailableTransitions('decision_pending')).toEqual([
      'submitted',
      'awarded',
      'unsuccessful',
      'withdrawn',
    ])

    expect(
      getLifecycleProgress({
        status: 'preparing',
        docsReady: 2,
        docsTotal: 4,
        tasksDone: 1,
        tasksTotal: 2,
      }).percent,
    ).toBe(50)
    expect(
      getLifecycleProgress({
        status: 'awarded',
        docsReady: 4,
        docsTotal: 4,
        tasksDone: 0,
        tasksTotal: 0,
      }).percent,
    ).toBe(100)
  })
})
