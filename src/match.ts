import type {Sch} from './data.real'
import {daysUntil} from './lib/dates'
import {categoryEligibility} from './lib/category'
export type Profile={name:string;level:string;field:string;cat:string;gender:''|'f'|'m';state:string;income:number|null;pct:number|null; minority?:boolean|null; disability?:boolean|null; ews?:boolean|null}
export type Check={label:string;status:'met'|'unmet'|'unknown'}
export const emptyProfile:Profile={name:'',level:'',field:'',cat:'',gender:'',state:'',income:null,pct:null}
const inr=(n:number|null)=>n===null?'Amount not specified':'₹'+n.toLocaleString('en-IN')
/** Score = criteria met / criteria we can judge. Unspecified criteria are skipped; unknown profile values are excluded, not penalised. */
export function match(s:Sch,p:Profile){
  const checks:Check[]=[]
  const add=(label:string,ok:boolean|null)=>checks.push({label,status:ok===null?'unknown':ok?'met':'unmet'})
  if(s.levels.length) add(`Study level: ${s.levels.join(' or ')}`,p.level?s.levels.includes(p.level):null)
  if(!s.fields.includes('Any'))add(`Field: ${s.fields.join(' or ')}`,p.field?s.fields.includes(p.field):null)
  const category = categoryEligibility(s,p)
  if (category !== true || s.cats.length) add('Category eligibility', category)
  if (s.minorityRequired || s.cats.includes('Minority')) add('Minority eligibility', p.minority === undefined ? (p.cat === 'Minority' ? true : null) : p.minority)
  if (s.disabilityRequired) add('Disability eligibility', p.disability ?? null)
  if(s.female)add('Open to women applicants',p.gender?p.gender==='f':null)
  if(s.maxIncome!==undefined)add(`Family income up to ${inr(s.maxIncome)}`,p.income===null||!Number.isFinite(p.income)||p.income<0?null:p.income<=s.maxIncome)
  if(s.minPct!==undefined)add(`At least ${s.minPct}% in last exam`,p.pct===null||!Number.isFinite(p.pct)||p.pct<0||p.pct>100?null:p.pct>=s.minPct)
  if(!s.states.includes('All'))add(`State: ${s.states.join(', ')}`,p.state?s.states.includes(p.state):null)
  const known=checks.filter(c=>c.status!=='unknown'),met=known.filter(c=>c.status==='met').length
  if(s.eligibilityComplete !== true || s.requirements?.some(r=>!r.supported)) add('Additional eligibility requirements', null)
  const eligibility = checks.some(c=>c.status==='unmet') ? 'not-eligible' : checks.some(c=>c.status==='unknown') || !checks.length ? 'unknown' : 'eligible'
  return{checks,met,known:known.length,score:known.length?Math.round(met/known.length*100):0,eligibility}
}
export const money=inr
export const daysLeft = (d: string | null) => daysUntil(d)
