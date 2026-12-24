import { memo, lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import { DATA, type Sch } from '../data'
import { daysLeft, money } from '../match'
import {
  STATUSES,
  useApp,
  type App as Tracked,
  type DocStatus,
  type Status,
} from '../store'
import { useActions, STATUS_LABEL } from '../lib/actions'
import {
  applicationStatus,
  formatShortDate,
  isClosed,
} from '../lib/dates'
import { getAppDocSummary, summarizeDocumentReadiness } from '../lib/documents'
import { calculateFundingOverview } from '../lib/funding'
import { useCountUp } from '../lib/hooks'
import { downloadCalendarIcs } from '../lib/ics'
import {
  ACTIVE_STATUSES,
  getAvailableTransitions,
  getLifecycleProgress,
  getPrimaryNextStatus,
  isPreSubmitStatus,
  OUTCOME_STATUSES,
} from '../lib/lifecycle'
import { SPRING, tabContent, useMotion } from '../lib/motion'
import { buildPlannerQueue } from '../lib/planner'
import { useUI } from '../lib/ui-store'
import { cn } from '../lib/utils'
import { Due } from '../components/Due'
import {
  IconBoard,
  IconCalendar,
  IconDocs,
  IconWallet,
} from '../components/Icons'
import { SegmentedMeter } from '../components/SegmentedMeter'
import { Stamp } from '../components/Stamp'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { controlClass } from '../components/ui/Field'

const PlannerPanel = lazy(() =>
  import('../components/PlannerPanel').then((m) => ({ default: m.PlannerPanel })),
)
const DocumentsPanel = lazy(() =>
  import('../components/DocumentsPanel').then((m) => ({
    default: m.DocumentsPanel,
  })),
)
const FundingPanel = lazy(() =>
  import('../components/FundingPanel').then((m) => ({ default: m.FundingPanel })),
)

type Item = { a: Tracked; s: Sch }
type TabId = 'board' | 'planner' | 'documents' | 'funding'

const TABS: { id: TabId; label: string; Icon: typeof IconBoard }[] = [
  { id: 'board', label: 'Lifecycle', Icon: IconBoard },
  { id: 'planner', label: 'Planner', Icon: IconCalendar },
  { id: 'documents', label: 'Documents', Icon: IconDocs },
  { id: 'funding', label: 'Funding', Icon: IconWallet },
]

const TrackerCard = memo(function TrackerCard({ item }: { item: Item }) {
  const { a, s } = item
  const docReadiness = useApp((st) => st.docReadiness)
  const {
    note,
    setAppDocOverride,
    setPersonalDeadline,
    setRenewal,
    setAwardedAmount,
  } = useApp.getState()
  const { moveTo, removeWithUndo } = useActions()
  const { reduce, tr } = useMotion()

  const docSummary = getAppDocSummary(a, s, docReadiness)
  const taskList = a.tasks ?? []
  const tasksDone = taskList.filter((t) => t.done).length
  const progress = getLifecycleProgress({
    status: a.status,
    docsReady: docSummary.readyCount + docSummary.naCount,
    docsTotal: docSummary.items.length,
    tasksDone,
    tasksTotal: taskList.length,
  })

  const nextStatus = getPrimaryNextStatus(a.status)
  const transitions = getAvailableTransitions(a.status)
  const showRenewal =
    a.status === 'submitted' ||
    a.status === 'decision_pending' ||
    a.status === 'awarded'

  return (
    <motion.li
      layout
      layoutId={`t-${s.id}`}
      transition={tr({ duration: 0.25, ease: 'easeOut' })}
      className="group/tracker relative list-none rounded-xl border-2 border-edge bg-surface p-3.5 text-fg shadow-hard-sm transition-[transform,opacity] duration-200 can-hover:hover:-translate-y-0.5 focus-within:-translate-y-0.5"
    >
      <Stamp id={s.id} />
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/s/${s.id}`}
          className="font-bold leading-snug underline-offset-2 can-hover:hover:underline focus-visible:underline"
        >
          {s.name}
        </Link>
        <span className="shrink-0 rounded-md border-2 border-edge bg-paper px-1.5 py-0.5 text-xs font-extrabold">
          {progress.percent}%
        </span>
      </div>
      <div
        aria-hidden="true"
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full border border-edge bg-paper"
      >
        <motion.div
          className="h-full origin-left bg-accent"
          initial={false}
          animate={{ scaleX: progress.percent / 100 }}
          transition={reduce ? { duration: 0 } : SPRING.soft}
        />
      </div>
      <p className="mt-0.5 text-xs text-muted">
        {s.isSample
          ? 'Demo'
          : `Checked ${s.lastVerified ?? 'date unknown'}`}{' '}
        · Availability: {applicationStatus(s)}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
        <span className="font-bold">
          {a.status === 'awarded' && a.awardedAmount != null
            ? `${money(a.awardedAmount)} awarded`
            : s.benefits?.[0] ?? money(s.amount)}
        </span>
        <Due d={s.deadline} />
      </p>
      {a.personalDeadline && (
        <p className="mt-1 text-xs font-bold text-accent-text">
          Personal target: {formatShortDate(a.personalDeadline)}
        </p>
      )}

      {isPreSubmitStatus(a.status) && (
        <div className="mt-2">
          <label htmlFor={`pdate-${s.id}`} className="block text-xs font-bold">
            Personal planning date
          </label>
          <input
            id={`pdate-${s.id}`}
            type="date"
            value={a.personalDeadline ?? ''}
            onChange={(e) =>
              setPersonalDeadline(s.id, e.target.value || null)
            }
            className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-edge bg-paper px-2.5 text-sm text-fg"
          />
        </div>
      )}

      <details className="mt-2.5 rounded-xl border-2 border-edge bg-paper/40 p-2.5" open={docSummary.missing.length > 0}>
        <summary className="cursor-pointer text-xs font-extrabold">
          Documents: {docSummary.readyCount + docSummary.naCount}/{docSummary.items.length || 0} ready
          {docSummary.missing.length > 0 ? ` (${docSummary.missing.length} pending)` : ''}
        </summary>
        {!s.isSample && !s.documentsKnown && (
          <p className="mt-2 text-xs text-muted">
            Document requirements not verified.
          </p>
        )}
        <ul className="mt-2 space-y-1.5">
          {docSummary.items.map((doc) => (
            <li
              key={doc.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-edge/40 bg-surface px-2.5 py-1.5 text-xs"
            >
              <span className="font-medium">{doc.name}</span>
              <select
                aria-label={`${doc.name} readiness for ${s.name}`}
                value={doc.overridden ? doc.status : 'shared'}
                onChange={(e) => {
                  const val = e.target.value
                  setAppDocOverride(
                    s.id,
                    doc.name,
                    val === 'shared' ? null : (val as DocStatus),
                  )
                }}
                className="min-h-[44px] rounded-lg border border-edge bg-paper px-2 text-xs font-bold text-fg"
              >
                <option value="shared">
                  Shared ({docReadiness[doc.name]?.status ?? (a.docs.includes(doc.name) ? 'ready' : 'pending')})
                </option>
                <option value="ready">Ready (this app)</option>
                <option value="pending">Pending (this app)</option>
                <option value="not-applicable">Not applicable</option>
              </select>
            </li>
          ))}
        </ul>
      </details>

      {a.status === 'awarded' && (
        <div className="mt-2">
          <label htmlFor={`award-${s.id}`} className="block text-xs font-bold">
            Confirmed award amount (₹, optional)
          </label>
          <input
            id={`award-${s.id}`}
            type="number"
            min={0}
            value={a.awardedAmount ?? ''}
            onChange={(e) =>
              setAwardedAmount(
                s.id,
                e.target.value === '' ? null : Number(e.target.value),
              )
            }
            placeholder={s.amount !== null ? String(s.amount) : 'Unspecified'}
            className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-edge bg-surface px-2.5 text-sm text-fg"
          />
        </div>
      )}

      {showRenewal && (
        <details className="mt-2 rounded-xl border-2 border-edge bg-paper p-2.5" open={Boolean(a.renewalDate || a.renewalNotes)}>
          <summary className="cursor-pointer text-xs font-extrabold">
            Renewal tracking{a.renewalDate ? ` · ${formatShortDate(a.renewalDate)}` : ''}
          </summary>
          <div className="mt-2 space-y-1.5">
            <label htmlFor={`ren-d-${s.id}`} className="block text-xs font-bold">
              Renewal review date
            </label>
            <input
              id={`ren-d-${s.id}`}
              type="date"
              value={a.renewalDate ?? ''}
              onChange={(e) => setRenewal(s.id, e.target.value || null)}
              className="min-h-[44px] w-full rounded-xl border-2 border-edge bg-surface px-2 text-xs text-fg"
            />
            <label htmlFor={`ren-n-${s.id}`} className="block text-xs font-bold">
              Renewal conditions / notes
            </label>
            <input
              id={`ren-n-${s.id}`}
              type="text"
              value={a.renewalNotes ?? ''}
              onChange={(e) => setRenewal(s.id, a.renewalDate ?? null, e.target.value)}
              placeholder="e.g. Maintain 75% attendance and pass exams"
              className="min-h-[44px] w-full rounded-xl border-2 border-edge bg-surface px-2 text-xs text-fg"
            />
          </div>
        </details>
      )}

      <label htmlFor={`n-${s.id}`} className="mt-2 block text-xs font-bold">
        Notes
      </label>
      <textarea
        id={`n-${s.id}`}
        rows={2}
        className={controlClass}
        value={a.notes}
        onChange={(e) => note(s.id, e.target.value)}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {nextStatus && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => moveTo(s, nextStatus)}
          >
            Move to {STATUS_LABEL[nextStatus]}
            <span className="sr-only">: {s.name}</span>
          </Button>
        )}
        <select
          aria-label={`Change stage for ${s.name}`}
          value=""
          onChange={(e) => {
            if (e.target.value) moveTo(s, e.target.value as Status)
          }}
          className="min-h-[44px] rounded-xl border-2 border-edge bg-surface px-2.5 text-xs font-bold text-fg"
        >
          <option value="">Other stage...</option>
          {transitions.map((st) => (
            <option key={st} value={st}>
              {STATUS_LABEL[st]}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => removeWithUndo(s)}
          className="text-accent-text"
        >
          Remove<span className="sr-only"> {s.name}</span>
        </Button>
      </div>
    </motion.li>
  )
})

export default function Tracker() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab') as TabId | null
  const activeTab: TabId =
    rawTab && TABS.some((t) => t.id === rawTab) ? rawTab : 'board'
  const setTab = (id: TabId) => setSearchParams({ tab: id }, { replace: true })

  const apps = useApp((s) => s.apps)
  const docReadiness = useApp((s) => s.docReadiness)
  const profile = useApp((s) => s.profile)
  const annualExpense = useApp((s) => s.annualExpense)
  const remove = useApp((s) => s.remove)
  const toast = useUI((s) => s.toast)
  const { reduce, tr } = useMotion()

  const [stageFilter, setStageFilter] = useState<'active' | 'outcomes' | 'all'>(
    'active',
  )

  const items: Item[] = useMemo(
    () =>
      apps
        .map((a) => ({ a, s: DATA.find((x) => x.id === a.id) }))
        .filter((x): x is Item => !!x.s),
    [apps],
  )
  const missing = useMemo(
    () => apps.filter((a) => !DATA.some((s) => s.id === a.id)),
    [apps],
  )

  const funding = useMemo(
    () => calculateFundingOverview(apps, DATA, annualExpense, profile),
    [apps, annualExpense, profile],
  )
  const shownPotential = useCountUp(funding.potentialCombinableTotal)

  const planner = useMemo(
    () => buildPlannerQueue(apps, DATA, docReadiness),
    [apps, docReadiness],
  )

  const docCentre = useMemo(
    () => summarizeDocumentReadiness(apps, DATA, docReadiness),
    [apps, docReadiness],
  )

  useEffect(() => {
    const onCmdExport = () => {
      if (!planner.calendarEvents.length) {
        toast('Nothing to export yet. Save a scholarship with a deadline or set a personal planning date.')
        return
      }
      downloadCalendarIcs(planner.calendarEvents)
      toast(
        `Calendar exported with ${planner.calendarEvents.length} date${planner.calendarEvents.length === 1 ? '' : 's'}`,
      )
    }
    window.addEventListener('grantly:download-calendar', onCmdExport)
    return () =>
      window.removeEventListener('grantly:download-calendar', onCmdExport)
  }, [planner.calendarEvents, toast])

  const preSubmit = items.filter((x) => isPreSubmitStatus(x.a.status))
  const inProgress = items.filter(
    (x) =>
      x.a.status === 'preparing' ||
      x.a.status === 'ready' ||
      x.a.status === 'submitted' ||
      x.a.status === 'decision_pending',
  ).length

  const closing = useMemo(
    () =>
      [...preSubmit]
        .filter((x) => !!x.s.deadline && !isClosed(x.s.deadline))
        .sort((a, b) =>
          (a.s.deadline ?? '9999-12-31').localeCompare(
            b.s.deadline ?? '9999-12-31',
          ),
        )
        .slice(0, 3),
    [preSubmit],
  )

  const strip = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) =>
        preSubmit.filter((x) => daysLeft(x.s.deadline) === i),
      ),
    [preSubmit],
  )
  const within30 = useMemo(
    () =>
      preSubmit
        .filter((x) => {
          const n = daysLeft(x.s.deadline)
          return n >= 0 && n < 30
        })
        .sort((a, b) =>
          (a.s.deadline ?? '9999-12-31').localeCompare(
            b.s.deadline ?? '9999-12-31',
          ),
        ),
    [preSubmit],
  )

  const exportIcs = () => {
    if (!planner.calendarEvents.length) {
      toast(
        'Nothing to export yet. Track open deadlines or add a personal planning date first.',
      )
      return
    }
    downloadCalendarIcs(planner.calendarEvents)
    toast(
      `Calendar downloaded with ${planner.calendarEvents.length} date${planner.calendarEvents.length === 1 ? '' : 's'}`,
    )
  }

  if (!items.length && !missing.length)
    return (
      <Card className="mx-auto max-w-xl text-center">
        <h1 className="text-3xl font-extrabold">Your tracker is empty</h1>
        <p className="mb-5 mt-2 text-muted">
          Save a scholarship from Discover to plan tasks, check reusable document readiness, and export dates.
        </p>
        <ButtonLink to="/discover">Find scholarships</ButtonLink>
      </Card>
    )

  const shownStatuses: readonly Status[] =
    stageFilter === 'active'
      ? ACTIVE_STATUSES
      : stageFilter === 'outcomes'
        ? OUTCOME_STATUSES
        : STATUSES

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold">My tracker</h1>
          <p className="mt-1 text-sm text-muted">
            Lifecycle stages, prioritized planner, reusable documents, and funding checks.
          </p>
        </div>
        <Button variant="ghost" onClick={exportIcs}>
          Download calendar (.ics)
        </Button>
      </div>

      {missing.length > 0 && (
        <Card as="section" className="mt-6">
          <h2 className="text-xl font-extrabold">
            Unavailable scholarship records
          </h2>
          <p className="text-sm text-muted">
            These saved records are no longer in the catalogue. Your notes and document checks are retained.
          </p>
          <ul className="mt-3 space-y-3">
            {missing.map((a) => (
              <li
                key={a.id}
                className="rounded-lg border-2 border-edge p-3"
              >
                <p className="font-bold">
                  Scholarship ID: {a.id} · {STATUS_LABEL[a.status]}
                </p>
                <p className="whitespace-pre-wrap">{a.notes || 'No notes'}</p>
                <p className="text-sm">
                  Documents checked: {a.docs.join(', ') || 'None'}
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    if (
                      window.confirm(
                        'Remove this unavailable record and its notes?',
                      )
                    )
                      remove(a.id)
                  }}
                >
                  Remove record
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <LayoutGroup id="tracker-tabs">
        <div
          role="tablist"
          aria-label="Tracker sections"
          className="mt-6 flex flex-wrap gap-2"
        >
          {TABS.map(({ id, label, Icon }, idx) => {
            const selected = activeTab === id
            return (
              <button
                key={id}
                id={`tab-${id}`}
                role="tab"
                tabIndex={selected ? 0 : -1}
                type="button"
                aria-selected={selected}
                aria-controls={`panel-${id}`}
                onClick={() => setTab(id)}
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
                  e.preventDefault()
                  const step = e.key === 'ArrowRight' ? 1 : -1
                  const next = TABS[(idx + step + TABS.length) % TABS.length].id
                  setTab(next)
                  document.getElementById(`tab-${next}`)?.focus()
                }}
                className={cn(
                  'relative inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-edge px-4 text-sm font-extrabold shadow-hard-sm transition-transform duration-150 active:translate-y-0.5',
                  selected
                    ? 'bg-accent text-on-accent'
                    : 'bg-surface text-fg can-hover:hover:-translate-y-0.5',
                )}
              >
                <Icon size={16} />
                {label}
                {id === 'planner' && planner.tasks.filter((t) => !t.done).length > 0 && (
                  <Badge tone="plain">
                    {planner.tasks.filter((t) => !t.done).length}
                  </Badge>
                )}
                {id === 'documents' && docCentre.missingAcrossApps.length > 0 && (
                  <Badge tone="plain">
                    {docCentre.missingAcrossApps.length}
                  </Badge>
                )}
                {selected && (
                  <motion.span
                    layoutId="tracker-tab-indicator"
                    aria-hidden="true"
                    transition={tr(SPRING.snappy)}
                    className="pointer-events-none absolute -bottom-[6px] left-3 right-3 h-1 rounded-full bg-accent"
                  />
                )}
              </button>
            )
          })}
        </div>
      </LayoutGroup>

      <section aria-label="Summary" className="my-6 grid gap-5 md:grid-cols-3">
        <Card>
          <p className="text-sm text-muted">
            Confirmed awards & combinable potential
          </p>
          <p
            className="odometer font-head text-3xl font-extrabold"
            aria-label={`Confirmed ${money(funding.confirmedTotal)}, potential ${money(funding.potentialCombinableTotal)}`}
          >
            {money(funding.confirmedTotal)} confirmed
          </p>
          <p className="mt-1 text-sm font-bold">
            + {money(shownPotential)} combinable active potential
          </p>
          <SegmentedMeter
            className="mt-3"
            value={funding.confirmedTotal}
            max={
              funding.confirmedTotal + funding.potentialCombinableTotal || 1
            }
            segments={10}
            fillClass="bg-accent"
            label={`${money(funding.confirmedTotal)} confirmed out of ${money(funding.confirmedTotal + funding.potentialCombinableTotal)} combinable total`}
          />
          {funding.potentialUnknownItems.length +
            funding.confirmedUnknownItems.length >
            0 && (
            <p className="mt-2 text-xs text-muted">
              {funding.potentialUnknownItems.length +
                funding.confirmedUnknownItems.length}{' '}
              tracked record(s) have unspecified numeric amounts.
            </p>
          )}
        </Card>
        <Card>
          <p className="text-sm text-muted">Applications in motion</p>
          <p className="font-head text-4xl font-extrabold">{inProgress}</p>
          <p className="mt-2 text-sm text-muted">
            Preparing, ready, submitted, or awaiting decision ·{' '}
            {docCentre.missingAcrossApps.length} pending document type(s)
          </p>
        </Card>
        <Card>
          <p className="mb-1 text-sm text-muted">Closing next (official dates)</p>
          {closing.length ? (
            <ul className="space-y-2 text-sm">
              {closing.map((x) => (
                <li
                  key={x.s.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate font-bold">{x.s.name}</span>
                  <Due d={x.s.deadline} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              No open dated deadlines pending.
            </p>
          )}
        </Card>
      </section>

      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'board' && (
          <motion.div
            key="board"
            id="panel-board"
            role="tabpanel"
            aria-labelledby="tab-board"
            variants={tabContent}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
            className="space-y-6"
          >
          <div className="grid gap-5 lg:grid-cols-2">
            <Card as="section" aria-labelledby="docs">
              <div className="flex items-center justify-between gap-2">
                <h2 id="docs" className="text-xl font-extrabold">
                  Missing documents across active apps
                </h2>
                <Button size="sm" variant="ghost" onClick={() => setTab('documents')}>
                  Manage all
                </Button>
              </div>
              {docCentre.missingAcrossApps.length ? (
                <ul className="mt-3 space-y-2 text-sm">
                  {docCentre.missingAcrossApps.slice(0, 4).map((m) => (
                    <li
                      key={m.doc}
                      className="flex items-center justify-between gap-3 rounded-xl border-2 border-edge bg-paper px-3 py-2"
                    >
                      <span className="font-bold">{m.doc}</span>
                      <span className="text-xs text-muted">
                        Needed for {m.apps.length}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted">
                  No verified pending documents blocking your pre-submission applications.
                </p>
              )}
            </Card>

            <Card as="section" aria-labelledby="strip">
              <h2 id="strip" className="text-xl font-extrabold">
                Next 30 days (official deadlines)
              </h2>
              <div aria-hidden="true" className="mb-1 mt-3 flex gap-0.5">
                {strip.map((d, i) => (
                  <span
                    key={i}
                    className={`h-9 flex-1 rounded-sm border-2 border-edge ${d.length ? 'bg-accent' : 'bg-surface'}`}
                  />
                ))}
              </div>
              <div
                aria-hidden="true"
                className="mb-3 flex justify-between text-xs text-muted"
              >
                <span>Today</span>
                <span>30 days</span>
              </div>
              {within30.length ? (
                <ul className="space-y-2 text-sm">
                  {within30.map((x) => (
                    <li
                      key={x.s.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">
                        {x.s.deadline
                          ? formatShortDate(x.s.deadline)
                          : 'Rolling or no deadline stated'}
                        : <span className="font-bold">{x.s.name}</span>
                      </span>
                      <Due d={x.s.deadline} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">
                  Nothing you are tracking closes in the next 30 days.
                </p>
              )}
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title text-2xl font-extrabold">
              Application lifecycle
            </h2>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['active', `Active (${items.filter((x) => ACTIVE_STATUSES.includes(x.a.status)).length})`],
                  ['outcomes', `Outcomes (${items.filter((x) => OUTCOME_STATUSES.includes(x.a.status)).length})`],
                  ['all', `All stages (${items.length})`],
                ] as const
              ).map(([val, label]) => (
                <Button
                  key={val}
                  size="sm"
                  variant={stageFilter === val ? 'primary' : 'ghost'}
                  onClick={() => setStageFilter(val)}
                  aria-pressed={stageFilter === val}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          <LayoutGroup>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {shownStatuses.map((st) => {
                const here = items.filter((x) => x.a.status === st)
                return (
                  <section
                    key={st}
                    aria-labelledby={`c-${st}`}
                    className="rounded-xl border-2 border-edge bg-paper/60 p-3"
                  >
                    <h3 id={`c-${st}`} className="mb-3 text-lg font-extrabold">
                      {STATUS_LABEL[st]}{' '}
                      <span className="text-muted">({here.length})</span>
                    </h3>
                    {here.length ? (
                      <ul className="space-y-3">
                        {here.map((it) => (
                          <TrackerCard key={it.s.id} item={it} />
                        ))}
                      </ul>
                    ) : (
                      <p className="rounded-xl border-2 border-dashed border-edge p-3 text-sm text-muted">
                        Nothing in {STATUS_LABEL[st].toLowerCase()}.
                      </p>
                    )}
                  </section>
                )
              })}
            </div>
          </LayoutGroup>
          </motion.div>
        )}

        {activeTab === 'planner' && (
          <motion.div
            key="planner"
            id="panel-planner"
            role="tabpanel"
            aria-labelledby="tab-planner"
            variants={tabContent}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
          >
            <Suspense
              fallback={
                <Card>
                  <p role="status" className="font-bold">
                    Loading planner...
                  </p>
                </Card>
              }
            >
              <PlannerPanel items={items} />
            </Suspense>
          </motion.div>
        )}

        {activeTab === 'documents' && (
          <motion.div
            key="documents"
            id="panel-documents"
            role="tabpanel"
            aria-labelledby="tab-documents"
            variants={tabContent}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
          >
            <Suspense
              fallback={
                <Card>
                  <p role="status" className="font-bold">
                    Loading document readiness...
                  </p>
                </Card>
              }
            >
              <DocumentsPanel items={items} />
            </Suspense>
          </motion.div>
        )}

        {activeTab === 'funding' && (
          <motion.div
            key="funding"
            id="panel-funding"
            role="tabpanel"
            aria-labelledby="tab-funding"
            variants={tabContent}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
          >
            <Suspense
              fallback={
                <Card>
                  <p role="status" className="font-bold">
                    Loading funding overview...
                  </p>
                </Card>
              }
            >
              <FundingPanel items={items} />
            </Suspense>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
