import { describe, expect, it } from 'vitest'
import { REAL, SAMPLE, scholarshipCatalog } from '../data'
import { emptyProfile, match } from '../match'
import { categoryEligibility } from './category'
import { rankOpportunities } from './intelligence'
import { calculateFundingOverview } from './funding'

const restricted = (cats: string[]) => ({ ...SAMPLE[0], cats })
describe('category eligibility', () => {
  it('rejects incompatible categories and supports multiple categories', () => {
    expect(categoryEligibility(restricted(['SC','ST']), {...emptyProfile, cat:'General'})).toBe(false)
    expect(categoryEligibility(restricted(['SC','ST']), {...emptyProfile, cat:'OBC'})).toBe(false)
    expect(categoryEligibility(restricted(['SC','ST']), {...emptyProfile, cat:'SC'})).toBe(true)
    expect(categoryEligibility(restricted(['VJNT']), {...emptyProfile, cat:'NT-B'})).toBe(true)
    expect(categoryEligibility(restricted(['SBC']), {...emptyProfile, cat:'VJNT'})).toBe(false)
    expect(categoryEligibility(restricted(['SC']), emptyProfile)).toBeNull()
  })
  it('keeps uncertain and independent dimensions separate', () => {
    expect(categoryEligibility({...REAL[3], cats:[]}, {...emptyProfile, cat:'General'})).toBeNull()
    expect(categoryEligibility({...REAL[3], cats:[], categoryScope:'all'}, {...emptyProfile, cat:'General'})).toBe(true)
    expect(categoryEligibility(restricted(['EWS']), {...emptyProfile, cat:'General'})).toBeNull()
    expect(categoryEligibility(restricted(['EWS']), {...emptyProfile, cat:'General', ews:true})).toBe(true)
    const s = {...restricted([]), minorityRequired:true, disabilityRequired:true, female:true}
    expect(match(s, {...emptyProfile, cat:'SC', minority:true, disability:false, gender:'f'}).eligibility).toBe('not-eligible')
    expect(match(s, {...emptyProfile, cat:'SC', minority:true, disability:true, gender:'m'}).eligibility).toBe('not-eligible')
  })
  it('filters before ranking and supports broad exploration', () => {
    const s = restricted(['SC'])
    const p = {...emptyProfile, cat:'General'}
    expect(rankOpportunities([s], p)).toHaveLength(0)
    expect(rankOpportunities([s], p, new Date(), {browseAll:true})[0].analysis.status).toBe('not-eligible')
    expect(scholarshipCatalog.discover('real')).toHaveLength(47)
  })
  it('excludes known mismatches from potential funding without deleting saved records', () => {
    const s = restricted(['SC'])
    const apps = [{id:s.id, status:'saved' as const, notes:'', docs:[]}]
    expect(calculateFundingOverview(apps, [s], null, {...emptyProfile, cat:'General'}).potentialRawTotal).toBe(0)
    expect(apps).toHaveLength(1)
  })
})
