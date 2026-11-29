import { REAL } from './data.real'
import { SAMPLE } from './data.sample'

export type { Sch } from './data.real'
export { REAL } from './data.real'
export { SAMPLE } from './data.sample'

// Local catalogue boundary; stable IDs remain the tracker references.
export const scholarshipCatalog = {
  list: (): readonly import('./data.real').Sch[] => [...REAL, ...SAMPLE],
  discover: (mode: 'real' | 'sample') => mode === 'real' ? REAL : SAMPLE,
  get: (id: string) => [...REAL, ...SAMPLE].find((s) => s.id === id),
}
export const DATA = scholarshipCatalog.list()
