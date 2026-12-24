import { REAL } from './data.real'
import { SAMPLE } from './data.sample'

export type { Sch } from './data.real'
export { REAL } from './data.real'
export { SAMPLE } from './data.sample'

export const isFreshOpportunity = (s: import('./data.real').Sch) => !s.lifecycle || s.lifecycle === 'active'
const FRESH_REAL = REAL.filter(isFreshOpportunity)
const ALL = [...REAL, ...SAMPLE]
const BY_ID = new Map(ALL.map(s => [s.id, s]))

// Local catalogue boundary; stable IDs remain the tracker references.
export const scholarshipCatalog = {
  list: (): readonly import('./data.real').Sch[] => ALL,
  discover: (mode: 'real' | 'sample') => mode === 'real' ? FRESH_REAL : SAMPLE,
  get: (id: string) => BY_ID.get(id),
}
export const DATA = scholarshipCatalog.list()
