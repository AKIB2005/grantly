import type { Sch } from '../data.real'
import type { Profile } from '../match'

const aliases: Record<string, string> = { open: 'General', general: 'General', 'vj/dt': 'VJ/DT', 'dt/vj': 'VJ/DT', vjnt: 'VJNT', obc: 'OBC', sc: 'SC', st: 'ST', sbc: 'SBC', sebc: 'SEBC', 'nt-b': 'NT-B', 'nt-c': 'NT-C', 'nt-d': 'NT-D' }
export function normalizeCategory(value: string): string | null {
  return aliases[value.trim().toLowerCase()] ?? null
}
export function categoryEligibility(s: Sch, p: Profile): boolean | null {
  const rules = s.cats.filter(c => c !== 'Minority')
  if (!rules.length) return s.categoryScope === 'all' || s.isSample || s.cats.includes('Minority') ? true : null
  const selected = normalizeCategory(p.cat)
  const checks = rules.map(rule => {
    if (rule === 'EWS') return p.ews === undefined ? (p.cat === 'EWS' ? true : null) : p.ews
    const required = normalizeCategory(rule)
    if (!selected || !required) return null
    if (required === selected) return true
    if (required === 'VJNT' && ['VJ/DT', 'NT-B', 'NT-C', 'NT-D'].includes(selected)) return true
    if (selected === 'VJNT' && ['VJ/DT', 'NT-B', 'NT-C', 'NT-D'].includes(required)) return null
    return false
  })
  return checks.includes(true) ? true : checks.includes(null) ? null : false
}
