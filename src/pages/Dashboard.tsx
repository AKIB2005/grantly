import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DATA, REAL, isFreshOpportunity } from '../data'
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
import { TACTILE_CARD_CLASS } from '../lib/motion'
import { cn } from '../lib/utils'
import { SegmentedMeter } from '../components/SegmentedMeter'
import { Due } from '../components/Due'
import {
  IconBoard,
  IconCalendar,
  IconDocs,
  IconRadar,
  IconWallet,
} from '../components/Icons'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'

export default function Dashboard() {
  const profile = useApp((s) => s.profile)
  const apps = useApp((s) => s.apps)
  const docReadiness = useApp((s) => s.docReadiness)
  const annualExpense = useApp((s) => s.annualExpense)

  const radar = useMemo(() => buildOpportunityRadar(REAL, profile), [profile])
  const planner = useMemo(
    () => buildPlannerQueue(apps, DATA, docReadiness),
    [apps, docReadiness],
  )
  const docsSummary = useMemo(
    () => summarizeDocumentReadiness(apps, DATA, docReadiness),
    [apps, docReadiness],
  )
  const funding = useMemo(
    () => calculateFundingOverview(apps, DATA, annualExpense, profile),
    [apps, annualExpense, profile],
  )

  const tracked = useMemo(() => new Set(apps.map((a) => a.id)), [apps])
  const closing = useMemo(
    () =>
      DATA.filter(
        (s) =>
          isFreshOpportunity(s) &&
          tracked.has(s.id) &&
          applicationStatus(s) === 'open' &&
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
    const items: { label: string; to: string; note: string; tag: string }[] =
      planner.tasks
        .filter((t) => !t.done)
        .slice(0, 3)
        .map((t) => ({
          label: t.title,
          to: `/tracker?tab=planner`,
          note: t.detail,
          tag: t.priority === 'urgent' ? 'Urgent' : 'Task',
        }))

    if (!items.length) {
      if (!profile.level) {
        items.push({
          label: 'Complete your basic student profile',
          to: '/onboarding',
          note: 'Add study level and details to score real schemes.',
          tag: 'Setup',
        })
      }
      if (!apps.length) {
        items.push({
          label: 'Shortlist your first scholarship',
          to: '/discover',
          note: 'Browse genuine schemes and save ones worth verifying.',
          tag: 'Discover',
        })
      }
      const nextRadar = radar.verifiedReady[0] ?? radar.needsVerification[0]
      if (nextRadar) {
        items.push({
          label: `Review ${nextRadar.s.name}`,
          to: `/s/${nextRadar.s.id}`,
          note: statusText(nextRadar.analysis.status),
          tag: 'Radar',
        })
      }
    }
    return items.slice(0, 3)
  }, [planner.tasks, profile.level, apps.length, radar])

  const radarHighlights = useMemo(
    () =>
      [
        ...radar.verifiedReady,
        ...radar.needsVerification,
        ...radar.profileGapMatches,
      ].slice(0, 4),
    [radar],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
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
            <IconCalendar size={17} /> Open planner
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
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              View queue
            </Link>
          </div>
          <ol className="mt-3 grid gap-3">
            {priorityActions.map((action, index) => (
              <li
                key={action.label}
                className="flex items-start gap-3 border-b-2 border-inverse-text/30 pb-3 last:border-0 last:pb-0"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-inverse-text font-head font-extrabold">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={action.to}
                      className="font-bold underline-offset-2 can-hover:hover:underline"
                    >
                      {action.label}
                    </Link>
                    <span className="rounded border border-inverse-text/60 px-1.5 py-0.5 text-[11px] font-bold">
                      {action.tag}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs opacity-90">{action.note}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card as="section" aria-labelledby="profile" className="lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 id="profile" className="flex items-center gap-2 text-xl font-extrabold">
              <IconDocs size={18} /> Readiness & profile
            </h2>
            <Badge tone="paper">
              {completeness.filled}/{completeness.total} fields
            </Badge>
          </div>
          <SegmentedMeter
            value={completeness.filled}
            max={completeness.total || 1}
            segments={completeness.total || 1}
            className="my-3"
            label={`${completeness.filled} of ${completeness.total} relevant profile details added`}
          />
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge tone="accent">{docsSummary.totalReady} docs ready</Badge>
            <Badge tone="plain">
              {docsSummary.missingAcrossApps.length} pending for active apps
            </Badge>
          </div>
          <p className="mt-2.5 text-sm text-muted">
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
            <h2 id="pipeline" className="flex items-center gap-2 text-xl font-extrabold">
              <IconBoard size={18} /> Application progress
            </h2>
            <Link
              to="/tracker"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Open board
            </Link>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {ACTIVE_STATUSES.map((status) => (
              <div key={status} className="text-center">
                <div className="grid h-12 place-items-center rounded-lg border-2 border-edge bg-paper font-head text-xl font-extrabold">
                  {apps.filter((a) => a.status === status).length}
                </div>
                <p className="mt-1 text-xs font-bold">{STATUS_LABEL[status]}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 border-t-2 border-edge pt-2.5 text-xs font-bold text-muted">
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
          <div className="flex items-center justify-between gap-2">
            <h2 id="deadline" className="flex items-center gap-2 text-xl font-extrabold">
              <IconCalendar size={18} /> Next 30 days (verified deadlines)
            </h2>
            <Link
              to="/tracker?tab=planner"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Personal targets
            </Link>
          </div>
          <div className="mt-3 flex h-10 gap-1" aria-hidden="true">
            {Array.from({ length: 30 }, (_, index) => (
              <span
                key={index}
                className={`flex-1 rounded-sm border-2 border-edge ${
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="recommended" className="flex items-center gap-2 text-xl font-extrabold">
              <IconRadar size={18} /> Opportunity radar
            </h2>
            <Link
              to="/discover"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Explore all
            </Link>
          </div>
          <div className="mt-1 flex flex-wrap gap-2 text-xs">
            <Badge tone="accent">Verified open: {radar.verifiedReady.length}</Badge>
            <Badge tone="paper">
              Requires verification: {radar.needsVerification.length}
            </Badge>
            <Badge tone="plain">
              Missing profile info: {radar.profileGapMatches.length}
            </Badge>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {radarHighlights.map(({ s, analysis, needsVerification, gaps }) => (
              <li
                key={s.id}
                className={cn(
                  'relative isolate flex items-start justify-between gap-3 rounded-xl border-2 border-edge bg-surface p-3 text-fg shadow-hard-sm',
                  TACTILE_CARD_CLASS,
                )}
              >
                <div className="min-w-0">
                  <Link
                    to={`/s/${s.id}`}
                    className="font-bold underline-offset-2 can-hover:hover:underline focus-visible:underline"
                  >
                    {s.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted">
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
            <h2 id="funding" className="flex items-center gap-2 text-xl font-extrabold">
              <IconWallet size={18} /> Funding overview
            </h2>
            <Link
              to="/tracker?tab=funding"
              className="inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
            >
              Details
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            <div className="rounded-xl border-2 border-edge bg-paper p-3">
              <p className="text-xs font-bold text-muted">Confirmed awards</p>
              <p className="font-head text-3xl font-extrabold">
                {money(funding.confirmedTotal)}
              </p>
            </div>
            <div className="rounded-xl border-2 border-edge bg-surface p-3">
              <p className="text-xs font-bold text-muted">
                Combinable active potential
              </p>
              <p className="font-head text-2xl font-extrabold">
                {money(funding.potentialCombinableTotal)}
              </p>
            </div>
          </div>
          {funding.confirmedGap !== null && (
            <p className="mt-3 text-xs font-bold">
              Confirmed funding gap: {money(funding.confirmedGap)}
            </p>
          )}
          <p className="mt-2 text-xs text-muted">
            Excludes{' '}
            {funding.potentialUnknownItems.length +
              funding.confirmedUnknownItems.length}{' '}
            unspecified amount(s) and prevents double-counting overlaps.
          </p>
        </Card>
      </div>
    </div>
  )
}
