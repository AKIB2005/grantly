import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DATA, REAL } from '../data'
import { daysLeft, money } from '../match'
import { useApp } from '../store'
import { applicationStatus } from '../lib/dates'
import { summarizeDocumentReadiness } from '../lib/documents'
import { calculateFundingOverview } from '../lib/funding'
import { profileHints } from '../lib/hints'
import { relevantCompleteness, statusText } from '../lib/intelligence'
import { ACTIVE_STATUSES, OUTCOME_STATUSES, STATUS_LABEL } from '../lib/lifecycle'
import { buildPlannerQueue } from '../lib/planner'
import { buildOpportunityRadar } from '../lib/radar'
import { SegmentedMeter } from '../components/SegmentedMeter'
import { Due } from '../components/Due'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'

export default function Dashboard() {
  const profile = useApp((s) => s.profile)
  const apps = useApp((s) => s.apps)
  const docReadiness = useApp((s) => s.docReadiness)
  const annualExpense = useApp((s) => s.annualExpense)

  const radar = useMemo(
    () => buildOpportunityRadar(REAL, profile),
    [profile],
  )
  const planner = useMemo(
    () => buildPlannerQueue(apps, DATA, docReadiness),
    [apps, docReadiness],
  )
  const docsSummary = useMemo(
    () => summarizeDocumentReadiness(apps, DATA, docReadiness),
    [apps, docReadiness],
  )
  const funding = useMemo(
    () => calculateFundingOverview(apps, DATA, annualExpense),
    [apps, annualExpense],
  )

  const tracked = useMemo(() => new Set(apps.map((a) => a.id)), [apps])
  const closing = useMemo(
    () =>
      DATA.filter(
        (s) =>
          tracked.has(s.id) &&
          !!s.deadline &&
          daysLeft(s.deadline) >= 0 &&
          daysLeft(s.deadline) < 30,
      )
        .sort((a, b) =>
          (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31'),
        )
        .slice(0, 3),
    [tracked],
  )

  const completeness = useMemo(
    () => relevantCompleteness(REAL, profile),
    [profile],
  )
  const hints = useMemo(() => profileHints(profile), [profile])

  const priorityActions = useMemo(() => {
    const items: { label: string; to: string; note: string }[] = planner.tasks
      .filter((t) => !t.done)
      .slice(0, 3)
      .map((t) => ({
        label: t.title,
        to: `/tracker?tab=planner`,
        note: t.detail,
      }))

    if (!items.length) {
      if (!profile.level) {
        items.push({
          label: 'Complete your basic student profile',
          to: '/onboarding',
          note: 'Add study level and details to score real schemes.',
        })
      }
      if (!apps.length) {
        items.push({
          label: 'Shortlist your first scholarship',
          to: '/discover',
          note: 'Browse real scholarships and save ones worth verifying.',
        })
      }
      const nextRadar = radar.verifiedReady[0] ?? radar.needsVerification[0]
      if (nextRadar) {
        items.push({
          label: `Review ${nextRadar.s.name}`,
          to: `/s/${nextRadar.s.id}`,
          note: statusText(nextRadar.analysis.status),
        })
      }
    }
    return items.slice(0, 3)
  }, [planner.tasks, profile.level, apps.length, radar])

  const radarHighlights = useMemo(
    () =>
      [...radar.verifiedReady, ...radar.needsVerification, ...radar.profileGapMatches].slice(
        0,
        4,
      ),
    [radar],
  )

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-accent-text">
            Your command centre
          </p>
          <h1 className="text-4xl font-extrabold">
            Good to see you
            {profile.name ? `, ${profile.name.split(' ')[0]}` : ''}.
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/tracker?tab=planner" variant="ghost">
            Open planner
          </ButtonLink>
          <ButtonLink to="/discover" variant="primary">
            Find more matches
          </ButtonLink>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-12">
        <Card
          as="section"
          aria-labelledby="today"
          className="lg:col-span-7 bg-fill-ink text-on-ink"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="today" className="section-title text-2xl font-extrabold">
              Priority actions
            </h2>
            <Link
              to="/tracker?tab=planner"
              className="text-sm font-bold underline underline-offset-2"
            >
              View queue
            </Link>
          </div>
          <ol className="mt-4 grid gap-3">
            {priorityActions.map((action, index) => (
              <li
                key={action.label}
                className="flex items-start gap-3 border-b-2 border-inverse-text/30 pb-3 last:border-0 last:pb-0"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-inverse-text font-head font-extrabold">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <Link
                    to={action.to}
                    className="font-bold underline-offset-2 can-hover:hover:underline"
                  >
                    {action.label}
                  </Link>
                  <p className="text-xs opacity-90">{action.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card as="section" aria-labelledby="profile" className="lg:col-span-5">
          <h2 id="profile" className="text-xl font-extrabold">
            Profile & document readiness
          </h2>
          <SegmentedMeter
            value={completeness.filled}
            max={completeness.total || 1}
            segments={completeness.total || 1}
            className="my-3"
            label={`${completeness.filled} of ${completeness.total} relevant profile details added`}
          />
          <p className="text-sm font-bold">
            {completeness.filled} of {completeness.total} relevant profile details ·{' '}
            {docsSummary.totalReady} doc{docsSummary.totalReady === 1 ? '' : 's'} ready,{' '}
            {docsSummary.missingAcrossApps.length} pending across active apps
          </p>
          <p className="mt-2 text-sm text-muted">
            {hints[0]?.text ??
              'Profile fields for supported checks are filled.'}{' '}
            Sharing sensitive details stays optional.
          </p>
          <div className="mt-3 flex flex-wrap gap-4">
            <Link
              to="/profile"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Profile & backup
            </Link>
            <Link
              to="/tracker?tab=documents"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Document readiness
            </Link>
          </div>
        </Card>

        <Card as="section" aria-labelledby="pipeline" className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="pipeline" className="text-xl font-extrabold">
              Application progress
            </h2>
            <Link
              to="/tracker"
              className="text-sm font-bold underline underline-offset-2"
            >
              Open board
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {ACTIVE_STATUSES.map((status) => (
              <div key={status} className="text-center">
                <div className="grid h-12 place-items-center rounded-lg border-2 border-edge bg-paper font-head text-xl font-extrabold">
                  {apps.filter((a) => a.status === status).length}
                </div>
                <p className="mt-1 text-xs font-bold">{STATUS_LABEL[status]}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 border-t-2 border-edge pt-2 text-xs font-bold text-muted">
            {OUTCOME_STATUSES.map((st) => (
              <span key={st}>
                {STATUS_LABEL[st]}:{' '}
                <span className="text-fg">
                  {apps.filter((a) => a.status === st).length}
                </span>
              </span>
            ))}
          </div>
        </Card>

        <Card as="section" aria-labelledby="deadline" className="lg:col-span-7">
          <h2 id="deadline" className="text-xl font-extrabold">
            Next 30 days (verified deadlines)
          </h2>
          <div className="mt-4 flex h-10 gap-1" aria-hidden="true">
            {Array.from({ length: 30 }, (_, index) => (
              <span
                key={index}
                className={`flex-1 border-2 border-edge ${
                  DATA.some(
                    (s) => tracked.has(s.id) && daysLeft(s.deadline) === index,
                  )
                    ? 'bg-accent'
                    : 'bg-paper'
                }`}
              />
            ))}
          </div>
          {closing.length ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-3">
              {closing.map((s) => (
                <li key={s.id} className="text-sm">
                  <Link
                    to={`/s/${s.id}`}
                    className="font-bold underline underline-offset-2"
                  >
                    {s.name}
                  </Link>
                  <span className="ml-2">
                    <Due d={s.deadline} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">
              No tracked scholarships have an open verified closing date in the next 30 days.
            </p>
          )}
        </Card>

        <Card
          as="section"
          aria-labelledby="recommended"
          className="lg:col-span-8"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="recommended" className="text-xl font-extrabold">
              Opportunity radar
            </h2>
            <Link
              to="/discover"
              className="text-sm font-bold underline underline-offset-2"
            >
              Explore all
            </Link>
          </div>
          <p className="mt-1 text-xs text-muted">
            Verified open: {radar.verifiedReady.length} · Requires verification:{' '}
            {radar.needsVerification.length} · Missing profile checks:{' '}
            {radar.profileGapMatches.length}
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {radarHighlights.map(({ s, analysis, needsVerification, gaps }) => (
              <li
                key={s.id}
                className="relative isolate flex items-start justify-between gap-3 rounded-xl border-2 border-edge bg-surface p-3 text-fg"
              >
                <div className="min-w-0">
                  <Link
                    to={`/s/${s.id}`}
                    className="font-bold underline-offset-2 can-hover:hover:underline focus-visible:underline"
                  >
                    {s.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {s.benefits?.[0] ?? money(s.amount)}
                  </p>
                  <p className="mt-1 text-xs font-bold text-accent-text">
                    Availability: {applicationStatus(s)}
                    {needsVerification ? ' (confirm officially)' : ''}
                  </p>
                  <p className="text-xs">{statusText(analysis.status)}</p>
                  {gaps.length > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      Next: {gaps[0].label}
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-lg border-2 border-edge bg-accent px-2 py-1 font-head font-extrabold text-on-accent">
                  {analysis.score}%
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card as="section" aria-labelledby="funding" className="lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="funding" className="text-xl font-extrabold">
              Funding overview
            </h2>
            <Link
              to="/tracker?tab=funding"
              className="text-sm font-bold underline underline-offset-2"
            >
              Details
            </Link>
          </div>
          <p className="mt-3 text-xs font-bold text-muted">Confirmed awards</p>
          <p className="font-head text-3xl font-extrabold">
            {money(funding.confirmedTotal)}
          </p>
          <p className="mt-2 text-xs font-bold text-muted">
            Combinable active potential
          </p>
          <p className="font-head text-2xl font-extrabold">
            {money(funding.potentialCombinableTotal)}
          </p>
          {funding.confirmedGap !== null && (
            <p className="mt-2 text-xs font-bold">
              Confirmed funding gap: {money(funding.confirmedGap)}
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            Excludes{' '}
            {funding.potentialUnknownItems.length +
              funding.confirmedUnknownItems.length}{' '}
            unspecified amount(s) and avoids double-counting incompatible awards.
          </p>
        </Card>
      </div>
    </div>
  )
}
