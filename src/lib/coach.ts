import type { Check } from '../match'

export type CoachPlan = {
  summary: string
  missing: string[]
}

export function coachPlan(checks: Check[]): CoachPlan {
  const missing = checks
    .filter((check) => check.status !== 'met')
    .map((check) => check.label)
  if (!missing.length) {
    return {
      summary:
        'You meet every criterion we could check. You are ready to apply.',
      missing,
    }
  }
  return {
    summary: checks.some((check) => check.status === 'unmet')
      ? 'A stated requirement is not met. Review the criteria before applying.'
      : 'More information is needed to check eligibility.',
    missing,
  }
}
