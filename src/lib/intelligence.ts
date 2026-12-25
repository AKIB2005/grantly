import { isFreshOpportunity, type Sch } from '../data'
import { match, type Check, type Profile } from '../match'
import { categoryEligibility } from './category'
import { applicationStatus, daysUntil } from './dates'

export type Gap = { kind: 'missing' | 'academic' | 'restriction' | 'provider'; label: string; action: string; field?: keyof Profile; sourceUrl?: string }
type EligibilityStatus = 'eligible' | 'not-eligible' | 'missing-profile' | 'incomplete-rules'
export function fieldForCheck(label: string): keyof Profile | undefined {
  if (label.startsWith('Study level')) return 'level'
  if (label.startsWith('Field')) return 'field'
  if (label.startsWith('Category')) return 'cat'
  if (label.startsWith('Minority eligibility')) return 'minority'
  if (label.startsWith('Disability eligibility')) return 'disability'
  if (label.startsWith('Open to women')) return 'gender'
  if (label.startsWith('Family income')) return 'income'
  if (label.startsWith('At least')) return 'pct'
  if (label.startsWith('State:')) return 'state'
  return undefined
}
export function analyse(s: Sch, p: Profile) {
  const result = match(s, p)
  const missing = result.checks.filter(c => c.status === 'unknown' && fieldForCheck(c.label))
  const unsupported = result.checks.some(c => c.label === 'Additional eligibility requirements')
  const status: EligibilityStatus = result.eligibility === 'not-eligible' ? 'not-eligible' : unsupported ? 'incomplete-rules' : missing.length ? 'missing-profile' : result.eligibility === 'eligible' ? 'eligible' : 'incomplete-rules'
  const gaps: Gap[] = result.checks.flatMap((c: Check): Gap[] => {
    const field = fieldForCheck(c.label)
    if (!field) return []
    if (c.status === 'unknown') return [{ kind: 'missing', label: c.label, field, action: 'Add this information only if you are comfortable sharing it.', sourceUrl: s.sourceUrl }]
    if (c.status !== 'unmet') return []
    if (field === 'pct') return [{ kind: 'academic', label: c.label, field, action: 'Review the required marks and consider opportunities with different thresholds.', sourceUrl: s.sourceUrl }]
    return [{ kind: 'restriction', label: c.label, field, action: 'Review the stated restriction and consider other opportunities.', sourceUrl: s.sourceUrl }]
  })
  if (unsupported) gaps.push({kind:'provider', label:'Additional eligibility requirements', action:'Verify the full requirements with the provider.', sourceUrl:s.sourceUrl})
  return { ...result, status, gaps, missing, unsupportedRequirements: s.requirements?.filter(r => !r.supported) ?? [], completeness: { known: result.known, total: result.checks.filter(c => !!fieldForCheck(c.label)).length } }
}
export const statusText = (status: ReturnType<typeof analyse>['status']) => ({eligible:'Meets all verified mandatory requirements', 'not-eligible':'A mandatory requirement is not met', 'missing-profile':'Student information needed', 'incomplete-rules':'Scholarship requirements need verification'})[status]

export function rankOpportunities(records: readonly Sch[], profile: Profile, now = new Date(), preferences: { field?: string; level?: string; browseAll?: boolean; category?: string } = {}) {
  const eligibilityOrder = { eligible: 0, 'missing-profile': 1, 'incomplete-rules': 2, 'not-eligible': 3 } as const
  const availabilityOrder = { open: 0, upcoming: 1, unknown: 2, closed: 3 } as const
  return records.filter(isFreshOpportunity).filter(s => preferences.browseAll || categoryEligibility(s, preferences.category ? { ...profile, cat: preferences.category } : profile) !== false).map(s => {
    const analysis = analyse(s, profile)
    const availability = applicationStatus(s, now)
    const preference = Number(!!preferences.field && (s.fields.includes(preferences.field) || s.fields.includes('Any'))) + Number(!!preferences.level && s.levels.includes(preferences.level))
    const deadline = s.deadline && daysUntil(s.deadline, now) >= 0 ? daysUntil(s.deadline, now) : Number.POSITIVE_INFINITY
    const completeness = analysis.completeness.total ? analysis.completeness.known / analysis.completeness.total : 0
    return { s, analysis, availability, preference, deadline, completeness }
  }).sort((a, b) => eligibilityOrder[a.analysis.status] - eligibilityOrder[b.analysis.status] || availabilityOrder[a.availability] - availabilityOrder[b.availability] || b.preference - a.preference || b.analysis.score - a.analysis.score || a.deadline - b.deadline || b.completeness - a.completeness || a.s.id.localeCompare(b.s.id))
}
export function simulate(s: Sch, profile: Profile, changes: Partial<Profile>) {
  const current = analyse(s, profile)
  const hypothetical = analyse(s, { ...profile, ...changes })
  const changed = hypothetical.checks.filter((c, i) => c.status !== current.checks[i]?.status)
  return { current, hypothetical, changed }
}

export function relevantCompleteness(records: readonly Sch[], profile: Profile) {
  const checks = records.filter(isFreshOpportunity).flatMap(s => analyse(s, profile).checks).filter(c => fieldForCheck(c.label))
  const fields = [...new Set(checks.map(c => fieldForCheck(c.label)!))]
  const missing = fields.filter(field => checks.some(c => fieldForCheck(c.label) === field && c.status === 'unknown'))
  return { filled: fields.length - missing.length, total: fields.length, missing }
}
