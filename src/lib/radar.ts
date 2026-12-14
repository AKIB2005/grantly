import type { Sch } from '../data'
import type { Profile } from '../match'
import { applicationStatus } from './dates'
import { analyse, rankOpportunities, type Gap } from './intelligence'

export type RadarEntry = {
  s: Sch
  analysis: ReturnType<typeof analyse>
  availability: ReturnType<typeof applicationStatus>
  gaps: Gap[]
  needsVerification: boolean
}

export type OpportunityRadarSummary = {
  verifiedReady: RadarEntry[]
  needsVerification: RadarEntry[]
  profileGapMatches: RadarEntry[]
  notEligibleCount: number
  excludedClosedCount: number
}

/**
 * Classifies opportunities from the existing intelligence engine without ever
 * treating unknown application availability as verified open.
 */
export function buildOpportunityRadar(
  records: readonly Sch[],
  profile: Profile,
  now = new Date(),
  preferences: { field?: string; level?: string } = {},
): OpportunityRadarSummary {
  const ranked = rankOpportunities(records, profile, now, preferences)
  const verifiedReady: RadarEntry[] = []
  const needsVerification: RadarEntry[] = []
  const profileGapMatches: RadarEntry[] = []
  let notEligibleCount = 0
  let excludedClosedCount = 0

  for (const item of ranked) {
    if (item.availability === 'closed') {
      excludedClosedCount += 1
      continue
    }
    if (item.analysis.status === 'not-eligible') {
      notEligibleCount += 1
      continue
    }

    const requiresVerification =
      item.availability === 'unknown' ||
      item.availability === 'upcoming' ||
      item.analysis.status === 'incomplete-rules'

    const entry: RadarEntry = {
      s: item.s,
      analysis: item.analysis,
      availability: item.availability,
      gaps: item.analysis.gaps,
      needsVerification: requiresVerification,
    }

    if (!requiresVerification && item.analysis.status === 'eligible') {
      verifiedReady.push(entry)
    } else if (requiresVerification) {
      needsVerification.push(entry)
    } else {
      profileGapMatches.push(entry)
    }
  }

  return {
    verifiedReady,
    needsVerification,
    profileGapMatches,
    notEligibleCount,
    excludedClosedCount,
  }
}
