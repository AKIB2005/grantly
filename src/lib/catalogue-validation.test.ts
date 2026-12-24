import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE, scholarshipCatalog } from '../data'
import { match, emptyProfile } from '../match'
import { applicationStatus } from './dates'
import { validateCatalogue } from './catalogue-validation'

describe('catalogue', () => {
  it('validates all records and keeps catalogue modes separate with stable demo IDs', () => {
    expect(validateCatalogue([...REAL, ...SAMPLE])).toEqual([])
    expect(scholarshipCatalog.discover('real').every(s => !s.isSample)).toBe(true)
    expect(scholarshipCatalog.discover('sample').every(s => s.isSample)).toBe(true)
    expect(SAMPLE.map(s => s.id)).toEqual(Array.from({length: 24}, (_, i) => String(i + 1)))
    expect(scholarshipCatalog.get('1')).toBe(SAMPLE[0])
  })
  it('rejects duplicates, invalid dates, URLs, funding, verification and status', () => {
    const record = { ...REAL[0], sourceUrl: 'http://bad', lastVerified: '', amount: -1, opensOn: '2026-12-30', deadline: '2026-12-01', applicationStatus: 'open' as const, fields: ['Unsupported'] }
    const errors = validateCatalogue([record, record], new Date('2026-11-29T12:00:00Z')).join(' ')
    for (const word of ['duplicate', 'source', 'verification', 'funding', 'date', 'status', 'unsupported']) expect(errors).toContain(word)
  })
  it('keeps unknown requirements and deadlines uncertain and recognizes expired dates', () => {
    expect(match(REAL[0], emptyProfile).eligibility).toBe('unknown')
    expect(applicationStatus(REAL[0], new Date('2026-11-29T12:00:00Z'))).toBe('unknown')
    expect(applicationStatus({ ...REAL[0], deadline: '2026-01-01' }, new Date('2026-11-29T12:00:00Z'))).toBe('unknown')
  })
  it('retains merged identifiers and excludes them from fresh opportunities', () => {
    const ids = ['ugc-pg-single-girl-child', 'ugc-pg-university-rank-holders', 'ugc-pg-professional-sc-st']
    expect(REAL).toHaveLength(50)
    expect(scholarshipCatalog.discover('real')).toHaveLength(47)
    expect(SAMPLE).toHaveLength(24)
    for (const id of ids) {
      const record = scholarshipCatalog.get(id)
      expect(record?.lifecycle).toBe('merged')
      expect(record?.successorId).toBe('ugc-national-pg')
      expect(scholarshipCatalog.discover('real').some(s => s.id === id)).toBe(false)
      expect(scholarshipCatalog.list().some(s => s.id === id)).toBe(true)
    }
  })

})
