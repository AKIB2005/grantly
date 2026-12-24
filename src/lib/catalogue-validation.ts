import { ALLOWED_CATEGORIES, ALLOWED_FIELDS, ALLOWED_LEVELS, ALLOWED_STATES, type Sch } from '../data.real.ts'

const dateValid = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
const urlValid = (value: string) => { try { const u = new URL(value); return u.protocol === 'https:' && !!u.hostname } catch { return false } }

export function validateCatalogue(records: readonly Sch[], _today = new Date()): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const s of records) {
    const error = (message: string) => errors.push(`${s.id}: ${message}`)
    if (!s.id || ids.has(s.id)) error('missing or duplicate ID')
    ids.add(s.id)
    if (!s.name || !s.provider || !s.desc) error('missing scheme information')
    if (s.amount !== null && (!Number.isFinite(s.amount) || s.amount <= 0)) error('invalid funding amount')
    if (s.maxIncome !== undefined && (!Number.isFinite(s.maxIncome) || s.maxIncome < 0)) error('invalid income limit')
    if (s.minPct !== undefined && (!Number.isFinite(s.minPct) || s.minPct < 0 || s.minPct > 100)) error('invalid percentage')
    for (const [values, allowed] of [[s.levels, ALLOWED_LEVELS], [s.fields, ALLOWED_FIELDS], [s.cats, ALLOWED_CATEGORIES], [s.states, [...ALLOWED_STATES, 'All']]] as const) if (values.some(v => !allowed.includes(v as never))) error('unsupported eligibility condition')
    for (const d of [s.deadline, s.opensOn, s.lastVerified]) if (d && !dateValid(d)) error('invalid date')
    if (s.opensOn && s.deadline && s.opensOn > s.deadline) error('opening date after closing date')
    for (const u of [s.sourceUrl, s.applicationUrl, ...(s.requirements ?? []).map(r => r.sourceUrl)]) if (u && !urlValid(u)) error('invalid URL')
    if (s.lifecycle && !['active', 'merged', 'discontinued', 'legacy'].includes(s.lifecycle)) error('invalid lifecycle')
    if (s.lifecycle === 'merged' && (!s.successorId || s.successorId === s.id)) error('missing or invalid successor')
    if (!s.isSample) {
      if (!s.sourceUrl || !urlValid(s.sourceUrl)) error('missing official source')
      if (s.verificationStatus !== 'verified' || !s.lastVerified || !dateValid(s.lastVerified)) error('missing verification information')
      if (s.requirements?.some(r => !r.supported) && s.eligibilityComplete) error('unsupported requirements cannot be fully evaluated')
      const date = s.lastVerified ?? ''
      if (s.applicationStatus === 'open' && (!s.opensOn || !s.deadline || !date || s.opensOn > date || s.deadline < date)) error('inconsistent open status')
      if (s.applicationStatus === 'upcoming' && (!s.opensOn || !date || s.opensOn <= date)) error('inconsistent upcoming status')
      if (s.applicationStatus === 'closed' && (!s.deadline || !date || s.deadline >= date)) error('inconsistent closed status')
    }
  }
  for (const s of records) if (s.successorId && !ids.has(s.successorId)) errors.push(`${s.id}: unknown successor`)
  return errors
}
