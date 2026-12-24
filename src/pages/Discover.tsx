import {
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { scholarshipCatalog, type Sch } from '../data'
import { daysLeft } from '../match'
import { useApp } from '../store'
import { CT, FD, LV } from '../lib/options'
import { CompareBar } from '../components/CompareBar'
import { IconFilter, IconRadar, IconSearch } from '../components/Icons'
import { QuickView } from '../components/QuickView'
import { RadarPanel } from '../components/RadarPanel'
import { ScholarshipCard } from '../components/ScholarshipCard'
import { Badge } from '../components/ui/Badge'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { controlClass } from '../components/ui/Field'
import { Sticker } from '../components/ui/Sticker'
import { AnimatedHeadline } from '../components/AnimatedHeadline'
import { useCountUp } from '../lib/hooks'
import { panelReveal, useMotion } from '../lib/motion'
import { rankOpportunities } from '../lib/intelligence'
import { cn } from '../lib/utils'

function Pick({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-bold">
        {label}
      </label>
      <select
        id={id}
        className={controlClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
    </div>
  )
}

export default function Discover() {
  const profile = useApp((s) => s.profile)
  const [q, setQ] = useState('')
  const [lvl, setLvl] = useState('')
  const [fld, setFld] = useState('')
  const [cat, setCat] = useState('')
  const [browseAll, setBrowseAll] = useState(false)
  const [win, setWin] = useState('0')
  const [only, setOnly] = useState(false)
  const [origin, setOrigin] = useState<'real' | 'sample'>('real')
  const [sort, setSort] = useState('match')
  const [eligibilityFilter, setEligibilityFilter] = useState('')
  const [availabilityFilter, setAvailabilityFilter] = useState('')
  const [relevanceFilter, setRelevanceFilter] = useState('')
  const [showRadar, setShowRadar] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [quick, setQuick] = useState<Sch | null>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const deferredQuery = useDeferredValue(q)
  const { reduce } = useMotion()
  const [showFilters, setShowFilters] = useState(() => {
    try {
      return window.matchMedia('(min-width: 1024px)').matches
    } catch {
      return false
    }
  })

  const catalogByOrigin = useMemo(
    () => scholarshipCatalog.discover(origin),
    [origin],
  )

  const rankedByOrigin = useMemo(
    () =>
      rankOpportunities(catalogByOrigin, profile, new Date(), {
        field: fld,
        level: lvl,
        browseAll,
        category: cat,
      }),
    [catalogByOrigin, profile, fld, lvl, cat, browseAll],
  )

  const { rows, closedRows } = useMemo(() => {
    const w = Number(win)
    const queryLower = deferredQuery.toLowerCase()
    const base = rankedByOrigin
      .filter(
        ({ s, analysis, availability }) =>
          (!deferredQuery ||
            (s.name + s.provider + (s.tags ?? []).join(' '))
              .toLowerCase()
              .includes(queryLower)) &&
          (!lvl || s.levels.includes(lvl)) &&
          (!fld ||
            fld === 'Any' ||
            s.fields.includes('Any') ||
            s.fields.includes(fld)) &&
          (!eligibilityFilter ||
            (eligibilityFilter === 'needs-info'
              ? analysis.status === 'missing-profile' ||
                analysis.status === 'incomplete-rules'
              : analysis.status === eligibilityFilter)) &&
          (!availabilityFilter ||
            (availability === availabilityFilter &&
              (availabilityFilter !== 'open' || !s.isSample))) &&
          (!relevanceFilter ||
            (analysis.known > 0 &&
              analysis.score >= Number(relevanceFilter))) &&
          (!w || (daysLeft(s.deadline) <= w && daysLeft(s.deadline) >= 0)) &&
          (!only || (analysis.eligibility === 'eligible' && analysis.score >= 70)),
      )
      .sort((a, b) =>
        sort === 'match'
          ? 0
          : Number(a.analysis.status === 'not-eligible') -
              Number(b.analysis.status === 'not-eligible') ||
            (sort === 'amount'
              ? (b.s.amount ?? -1) - (a.s.amount ?? -1)
              : (a.s.deadline ?? '9999-12-31').localeCompare(
                  b.s.deadline ?? '9999-12-31',
                )),
      )

    return {
      rows: base.filter(({ availability }) => availability !== 'closed'),
      closedRows: base.filter(({ availability }) => availability === 'closed'),
    }
  }, [
    rankedByOrigin,
    deferredQuery,
    lvl,
    fld,
    cat,
    win,
    only,
    sort,
    eligibilityFilter,
    availabilityFilter,
    relevanceFilter,
  ])

  const clear = () => {
    setQ('')
    setLvl('')
    setFld('')
    setCat('')
    setWin('0')
    setOnly(false)
    setEligibilityFilter('')
    setAvailabilityFilter('')
    setRelevanceFilter('')
  }
  const activeFilters = [
    lvl,
    fld,
    cat,
    win !== '0' ? win : '',
    only ? 'strong' : '',
    eligibilityFilter,
    availabilityFilter,
    relevanceFilter,
    origin !== 'real' ? origin : '',
  ].filter(Boolean).length
  const strongCount = rows.filter(
    ({ analysis }) => analysis.eligibility === 'eligible' && analysis.score >= 70,
  ).length

  const open = useMemo(
    () => rankedByOrigin.filter(({ availability }) => availability === 'open'),
    [rankedByOrigin],
  )
  const openStrong = useMemo(
    () =>
      open.filter(
        ({ analysis }) =>
          analysis.eligibility === 'eligible' && analysis.score >= 70,
      ),
    [open],
  )
  const closing = useMemo(
    () => open.filter(({ s }) => daysLeft(s.deadline) <= 14),
    [open],
  )
  const nOpen = useCountUp(open.length, 700)
  const nStrong = useCountUp(openStrong.length, 700)
  const nClosing = useCountUp(closing.length, 700)
  const stats = [
    { label: 'Verified open now', value: nOpen, final: open.length },
    { label: 'Strong matches', value: nStrong, final: openStrong.length },
    { label: 'Closing in 14 days', value: nClosing, final: closing.length },
  ]

  return (
    <>
      <section
        aria-labelledby="discover-title"
        className="relative overflow-hidden rounded-xl border-2 border-edge bg-accent p-6 text-on-accent shadow-hard sm:p-8"
      >
        <Sticker
          rotate={3}
          tone="plain"
          className="float-slow absolute right-4 top-4 hidden sm:inline-block"
        >
          {origin === 'real' ? 'Official sources' : 'Demo data'}
        </Sticker>
        <h1
          id="discover-title"
          className="max-w-2xl text-4xl font-extrabold leading-[1.05] sm:text-6xl"
        >
          <AnimatedHeadline text="Scholarships for you" />
        </h1>
        <p className="mt-3 max-w-2xl text-lg font-medium">
          Sorted by eligibility clarity and fit. Unknown application windows are
          never marked open.
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-4 text-fg">
          <div className="w-full max-w-xs">
            <Pick
              id="catalogue-mode"
              label="Catalogue"
              value={origin}
              onChange={(v) =>
                startTransition(() => setOrigin(v as 'real' | 'sample'))
              }
            >
              <option value="real">Genuine schemes</option>
              <option value="sample">Demo mode</option>
            </Pick>
          </div>
          <Badge tone="plain" className="min-h-[44px] px-3 text-sm">
            {origin === 'real'
              ? 'Official scheme details verified; confirm live cycle on source page.'
              : 'Fictional examples only; these cannot be used to apply.'}
          </Badge>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {stats.map((st, i) => (
            <li
              key={st.label}
              className="rounded-xl border-2 border-edge bg-surface p-3 text-fg shadow-hard-sm"
            >
              <p className="odometer font-head text-4xl font-extrabold">
                <span aria-hidden="true">{st.value}</span>
                <span className="sr-only">{st.final}</span>
              </p>
              <p className="text-sm font-bold">{st.label}</p>
              <span
                aria-hidden="true"
                className="bar-grow mt-2 block h-1.5 rounded-full bg-accent"
                style={{ animationDelay: `${0.3 + i * 0.12}s` }}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* Slim sticky toolbar: always reachable, never tall enough to cover results. */}
      <div
        data-no-reveal
        className="sticky top-0 z-30 -mx-4 mt-6 border-b-2 border-edge bg-surface px-4 py-2"
      >
        <section
          aria-labelledby="filters"
          className="mx-auto flex max-w-6xl flex-wrap items-center gap-2"
        >
          <h2 id="filters" className="sr-only">
            Search and filters
          </h2>
          <div className="relative min-w-0 flex-1 basis-48">
            <label htmlFor="search" className="sr-only">
              Search by name or provider (press / to jump here)
            </label>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            >
              <IconSearch size={17} />
            </span>
            <input
              id="search"
              type="search"
              className={cn(controlClass, 'pl-9')}
              placeholder="Search scholarships  ( / )"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button
            type="button"
            aria-expanded={showFilters}
            aria-controls="filter-panel"
            onClick={() => setShowFilters((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-edge bg-surface px-3.5 font-bold shadow-hard-sm transition-[transform,box-shadow] duration-200 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none can-hover:hover:-translate-y-0.5"
          >
            <IconFilter size={16} />
            Filters{activeFilters > 0 ? ` (${activeFilters})` : ''}
            <span aria-hidden="true">{showFilters ? '−' : '+'}</span>
          </button>
          <button
            type="button"
            aria-expanded={showRadar}
            aria-controls="opportunity-radar-panel"
            onClick={() => setShowRadar((v) => !v)}
            className={cn(
              'inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-edge px-3.5 font-bold shadow-hard-sm transition-[transform,box-shadow] duration-200 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none can-hover:hover:-translate-y-0.5',
              showRadar ? 'bg-accent text-on-accent' : 'bg-surface text-fg',
            )}
          >
            <IconRadar size={16} />
            Opportunity radar
          </button>
          <p
            role="status"
            aria-live="polite"
            className="w-full text-sm font-bold sm:w-auto"
          >
            {rows.length} scholarship{rows.length === 1 ? '' : 's'},{' '}
            {strongCount} strong match{strongCount === 1 ? '' : 'es'}
          </p>
        </section>
      </div>

      <AnimatePresence initial={false}>
        {showFilters && (
          <motion.div
            key="panel"
            id="filter-panel"
            data-no-reveal
            variants={panelReveal}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
          >
            <Card className="mt-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Pick
                  id="f-lvl"
                  label="Study level"
                  value={lvl}
                  onChange={(v) => startTransition(() => setLvl(v))}
                >
                  <option value="">All levels</option>
                  {LV.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </Pick>
                <Pick
                  id="f-fld"
                  label="Field"
                  value={fld}
                  onChange={(v) => startTransition(() => setFld(v))}
                >
                  <option value="">All fields</option>
                  {FD.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </Pick>
                <label className="flex items-center gap-2"><input type="checkbox" checked={browseAll} onChange={e => setBrowseAll(e.target.checked)} /> Browse all categories, including known mismatches</label>
                <Pick
                  id="f-cat"
                  label="Category"
                  value={cat}
                  onChange={(v) => startTransition(() => setCat(v))}
                >
                  <option value="">All categories</option>
                  {CT.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </Pick>
                <Pick
                  id="f-win"
                  label="Deadline"
                  value={win}
                  onChange={(v) => startTransition(() => setWin(v))}
                >
                  <option value="0">Any deadline</option>
                  <option value="14">Within 14 days</option>
                  <option value="30">Within 30 days</option>
                  <option value="90">Within 90 days</option>
                </Pick>
                <Pick
                  id="f-sort"
                  label="Sort by"
                  value={sort}
                  onChange={(v) => startTransition(() => setSort(v))}
                >
                  <option value="match">Best match</option>
                  <option value="deadline">Soonest deadline</option>
                  <option value="amount">Highest amount</option>
                </Pick>
                <Pick
                  id="f-eligibility"
                  label="Eligibility"
                  value={eligibilityFilter}
                  onChange={setEligibilityFilter}
                >
                  <option value="">All eligibility states</option>
                  <option value="eligible">Meets stated requirements</option>
                  <option value="needs-info">Needs more information</option>
                  <option value="not-eligible">
                    Does not meet requirements
                  </option>
                </Pick>
                <Pick
                  id="f-availability"
                  label="Application availability"
                  value={availabilityFilter}
                  onChange={setAvailabilityFilter}
                >
                  <option value="">All availability states</option>
                  <option value="open">Verified open</option>
                  <option value="unknown">Unknown</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="closed">Closed</option>
                </Pick>
                <Pick
                  id="f-relevance"
                  label="Suitability on known checks"
                  value={relevanceFilter}
                  onChange={setRelevanceFilter}
                >
                  <option value="">Any suitability</option>
                  <option value="70">70% or higher</option>
                  <option value="100">100% of known checks</option>
                </Pick>
                <label className="flex min-h-[44px] items-center gap-3 self-end font-bold">
                  <input
                    type="checkbox"
                    checked={only}
                    onChange={(e) => setOnly(e.target.checked)}
                    className="h-6 w-6 accent-accent"
                  />
                  Strong matches only
                </label>
                {activeFilters > 0 && (
                  <button
                    type="button"
                    onClick={clear}
                    className="min-h-[44px] self-end rounded-lg border-2 border-edge bg-surface px-3 font-bold transition-[transform,opacity] duration-200 can-hover:hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
                  >
                    Clear all ({activeFilters})
                  </button>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {showRadar && (
          <motion.div
            key="radar"
            id="opportunity-radar-panel"
            data-no-reveal
            variants={panelReveal}
            initial={reduce ? false : 'hidden'}
            animate="show"
            exit={reduce ? undefined : 'exit'}
            className="mt-6"
          >
            <RadarPanel
              records={catalogByOrigin}
              profile={profile}
              preferences={{ field: fld, level: lvl }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <section
        aria-labelledby="results"
        className="mt-8 scroll-mt-24 pb-28 pt-2"
        aria-busy={isPending}
      >
        <h2 id="results" className="section-title mb-5 text-2xl font-extrabold">
          {rows.length} scholarship{rows.length === 1 ? '' : 's'}
        </h2>
        {rows.length ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {rows.map(({ s, analysis }) => (
              <li key={s.id}>
                <ScholarshipCard
                  s={s}
                  score={analysis.score}
                  checks={analysis.checks}
                  analysis={analysis}
                  onQuickView={(sch, el) => {
                    trigger.current = el
                    setQuick(sch)
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <Card className="text-center">
            <p className="text-lg font-extrabold">
              {origin === 'real'
                ? 'No genuine schemes match these filters.'
                : 'No scholarships match these filters.'}
            </p>
            <p className="mb-4 text-muted">
              Clear the filters or turn off “Strong matches only”.
            </p>
            <button
              type="button"
              onClick={clear}
              className="min-h-[44px] rounded-xl border-2 border-edge bg-accent px-5 font-bold text-on-accent shadow-hard active:translate-x-1 active:translate-y-1 active:shadow-none"
            >
              Clear filters
            </button>
          </Card>
        )}
        {closedRows.length > 0 && (
          <details className="mt-8">
            <summary className="min-h-[44px] cursor-pointer rounded-xl border-2 border-edge bg-surface p-4 font-extrabold">
              Closed ({closedRows.length})
            </summary>
            <ul className="mt-4 grid gap-5 md:grid-cols-2">
              {closedRows.map(({ s, analysis }) => (
                <li key={s.id} className="opacity-75">
                  <ScholarshipCard
                    s={s}
                    score={analysis.score}
                    checks={analysis.checks}
                    analysis={analysis}
                    onQuickView={(sch, el) => {
                      trigger.current = el
                      setQuick(sch)
                    }}
                  />
                </li>
              ))}
            </ul>
          </details>
        )}
        {!profile.level && (
          <p className="mt-6 text-muted">
            Scores are rough until you add details.{' '}
            <ButtonLink
              to="/onboarding"
              variant="ghost"
              size="sm"
              className="ml-1"
            >
              Build my profile
            </ButtonLink>
          </p>
        )}
      </section>

      <QuickView s={quick} onClose={() => setQuick(null)} />
      <CompareBar />
    </>
  )
}
