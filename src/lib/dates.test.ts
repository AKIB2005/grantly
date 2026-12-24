import { describe, expect, it } from 'vitest'
import { REAL } from '../data'
import { applicationStatus, daysUntil, verifiedWindowExpired } from './dates'
import { validateCatalogue } from './catalogue-validation'

describe('India calendar and verified availability', () => {
  const record = { ...REAL.find(s => s.id === 'aicte-pragati-degree')! }
  it('uses Indian calendar days independently of the browser timezone', () => {
    expect(daysUntil('2026-12-31', new Date('2026-12-30T18:29:59Z'))).toBe(1)
    expect(daysUntil('2026-12-31', new Date('2026-12-30T18:30:00Z'))).toBe(0)
    expect(daysUntil('2026-12-31', new Date('2026-12-31T18:30:00Z'))).toBe(-1)
  })
  it('keeps a verified window open through its last India calendar day', () => {
    expect(applicationStatus(record, new Date('2026-12-30T10:00:00Z'))).toBe('open')
    expect(applicationStatus(record, new Date('2026-12-31T18:29:59Z'))).toBe('open')
    expect(applicationStatus(record, new Date('2026-12-31T18:30:00Z'))).toBe('unknown')
    expect(verifiedWindowExpired(record, new Date('2026-12-31T18:30:00Z'))).toBe(true)
  })
  it('keeps unknown and explicitly closed statuses distinct', () => {
    expect(applicationStatus({ ...record, applicationStatus: 'unknown', deadline: null })).toBe('unknown')
    expect(applicationStatus({ ...record, applicationStatus: 'closed', deadline: '2026-12-11' }, new Date('2027-01-01T00:00:00Z'))).toBe('closed')
  })
  it('accepts historical verified windows without relaxing contradictory metadata', () => {
    expect(validateCatalogue([record], new Date('2027-01-01T00:00:00Z'))).toEqual([])
    expect(validateCatalogue([{ ...record, opensOn: '2027-01-01' }]).join()).toMatch(/date|status/)
  })
})
