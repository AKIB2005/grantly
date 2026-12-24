export type EligibilityRules = {
  levels: string[]
  fields: string[]
  cats: string[]
  female?: boolean
  maxIncome?: number
  minPct?: number
  states: string[]
  eligibilityComplete?: boolean
}
export type Sch = EligibilityRules & {
  id: string
  name: string
  provider: string
  desc: string
  amount: number | null
  amountCovers?: string
  deadline: string | null
  docs: string[]
  steps: string[]
  sourceUrl?: string
  lastVerified?: string
  isSample?: boolean
  tags?: string[]
  cycle?: string
  applicationStatus?: 'open' | 'closed' | 'upcoming' | 'unknown'
  benefits?: string[]
  applicationUrl?: string | null
  opensOn?: string | null
  category?: string
  requirements?: { description: string; sourceUrl: string; supported: boolean }[]
  renewal?: string | null
  verificationStatus?: 'verified' | 'unverified'
  documentsKnown?: boolean
}

export const ALLOWED_LEVELS = ['Class 10-12', 'Undergraduate', 'Postgraduate', 'PhD'] as const
export const ALLOWED_FIELDS = ['Engineering', 'Medicine', 'Science', 'Commerce', 'Arts', 'Law', 'Any'] as const
export const ALLOWED_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Minority'] as const
export const ALLOWED_STATES = ['Maharashtra', 'Karnataka', 'Gujarat', 'Delhi', 'Tamil Nadu', 'Uttar Pradesh'] as const

const verified = '2026-11-29'
const nsp = 'https://scholarships.gov.in/'
const ugc = 'University Grants Commission'
const base = { amount: null, deadline: null, opensOn: null, fields: ['Any'], cats: [], states: ['All'], docs: [], steps: [], eligibilityComplete: false, applicationStatus: 'unknown' as const, verificationStatus: 'verified' as const, lastVerified: verified, documentsKnown: false }
export const REAL: Sch[] = [
  { ...base, id: 'ugc-pg-single-girl-child', name: 'P.G. Indira Gandhi Scholarship for Single Girl Child', provider: ugc, desc: 'Financial assistance for eligible single girl children pursuing regular postgraduate study.', category: 'Postgraduate', levels: ['Postgraduate'], female: true, sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship4', applicationUrl: null, benefits: ['The UGC page lists ₹36,200 per annum for two years; current availability is unconfirmed.'], requirements: [{ description: 'Single girl child; first-year regular full-time master’s admission and age limit apply.', sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship4', supported: false }], renewal: null },
  { ...base, id: 'ugc-pg-university-rank-holders', name: 'P.G. Scholarship for University Rank Holders', provider: ugc, desc: 'Postgraduate assistance for first and second university rank holders at undergraduate level.', category: 'Merit', levels: ['Postgraduate'], sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship1', applicationUrl: nsp, benefits: ['The UGC page lists ₹37,200 per annum for two years; current availability is unconfirmed.'], requirements: [{ description: 'First or second undergraduate university rank and postgraduate admission.', sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship1', supported: false }], renewal: null },
  { ...base, id: 'ugc-pg-professional-sc-st', name: 'P.G. Scholarship for Professional Courses for SC/ST candidates', provider: ugc, desc: 'Postgraduate professional-course assistance for eligible SC and ST students.', category: 'SC/ST', levels: ['Postgraduate'], cats: ['SC', 'ST'], sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship3', applicationUrl: null, benefits: ['The UGC page lists ₹78,000 per annum for ME/MTech and ₹45,000 for other professional courses; current availability is unconfirmed.'], requirements: [{ description: 'Professional postgraduate study at a recognized institution.', sourceUrl: 'https://www.ugc.gov.in/Scholarships/stu_Scholarship3', supported: false }], renewal: null },
  { ...base, id: 'mh-state-open-merit', name: 'State Government Open Merit Scholarship', provider: 'Directorate of Higher Education, Maharashtra', desc: 'Merit scholarship for eligible Maharashtra students in specified undergraduate streams.', category: 'Merit', levels: ['Undergraduate'], fields: ['Arts', 'Commerce', 'Science', 'Law'], states: ['Maharashtra'], sourceUrl: 'https://www.mahadbt.maharashtra.gov.in/SchemeData/SchemeData?str=E9DDFA703C38E51AED33CA69606C0CC2EF25388FB8EC7046E5E9B1E993657CEB', applicationUrl: 'https://mahadbt.maharashtra.gov.in/', benefits: ['The official scheme page lists ₹100 per month.'], docs: ['Previous year marksheet', 'Domicile certificate', 'Bonafide certificate'], documentsKnown: true, requirements: [{ description: 'At least 60% in Class 12 and study in Maharashtra; selection is merit-based.', sourceUrl: 'https://www.mahadbt.maharashtra.gov.in/SchemeData/SchemeData?str=E9DDFA703C38E51AED33CA69606C0CC2EF25388FB8EC7046E5E9B1E993657CEB', supported: false }], renewal: null },
  { ...base, id: 'pm-usp-csss', name: 'PM-USP Central Sector Scheme of Scholarship for College and University Students', provider: 'Ministry of Education, Government of India', desc: 'Merit-cum-means assistance for eligible students pursuing regular higher education.', category: 'Merit and income', levels: ['Undergraduate', 'Postgraduate'], maxIncome: 450000, sourceUrl: 'https://www.education.gov.in/sites/upload_files/mhrd/files/upload_document/FAQs_PM_USP2526.pdf', applicationUrl: nsp, cycle: '2025-26 (guidance; current cycle unverified)', benefits: ['Official 2025–26 guidance describes benefits by year of study; confirm current rates.'], requirements: [{ description: 'Above the 80th percentile in Class XII board results, regular study and other conditions apply.', sourceUrl: 'https://www.education.gov.in/sites/upload_files/mhrd/files/upload_document/FAQs_PM_USP2526.pdf', supported: false }], renewal: 'Official guidelines specify academic performance and attendance conditions; confirm current rules.' },
  { ...base, lastVerified: '2026-12-24', id: 'national-top-class-st', name: 'National Scholarship Scheme (Top Class) for Higher Education of ST Students', provider: 'Ministry of Tribal Affairs, Government of India', desc: 'Scholarships for ST students in prescribed courses at institutions identified by the ministry.', category: 'ST', levels: ['Undergraduate', 'Postgraduate'], cats: ['ST'], maxIncome: 600000, sourceUrl: 'https://tribal.nic.in/ScholarshiP.aspx', applicationUrl: nsp, benefits: ['Tuition fees, living expenses, and allowances for books and a computer, subject to scheme rules.'], requirements: [{ description: 'Admission to a prescribed course at a ministry-identified institution and merit-based selection; other scheme conditions apply.', sourceUrl: 'https://tribal.nic.in/ScholarshiP.aspx', supported: false }], renewal: 'Scholarship covers the course duration subject to scheme conditions.' },
  { ...base, lastVerified: '2026-12-24', id: 'post-matric-sc', name: 'Post-Matric Scholarship for SC Students', provider: 'Ministry of Social Justice and Empowerment, Government of India', desc: 'Financial assistance for Scheduled Caste students pursuing post-matriculation studies in India.', category: 'SC', levels: ['Class 10-12', 'Undergraduate', 'Postgraduate', 'PhD'], cats: ['SC'], sourceUrl: 'https://socialjustice.gov.in/schemes/25', applicationUrl: null, benefits: ['Financial assistance for eligible post-matriculation studies, subject to scheme and state rules.'], requirements: [{ description: 'Post-matriculation study in India and selection by the state or union territory of domicile; income, course and other conditions apply.', sourceUrl: 'https://socialjustice.gov.in/schemes/25', supported: false }], renewal: null },
  { ...base, lastVerified: '2026-12-24', id: 'top-class-sc', name: 'Central Sector Scholarship of Top Class Education for SC Students', provider: 'Ministry of Social Justice and Empowerment, Government of India', desc: 'Financial support for SC students studying beyond Class 12 in ministry-empanelled institutions.', category: 'SC', levels: ['Undergraduate', 'Postgraduate'], cats: ['SC'], sourceUrl: 'https://socialjustice.gov.in/schemes/27', applicationUrl: null, benefits: ['Financial support subject to the applicable scheme guidelines and institutional allocation.'], requirements: [{ description: 'Admission to an eligible course in an empanelled institution; income, selection and other scheme conditions apply.', sourceUrl: 'https://socialjustice.gov.in/schemes/27', supported: false }], renewal: null },
]
