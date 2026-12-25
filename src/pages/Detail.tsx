import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { scholarshipCatalog } from '../data'
import { money } from '../match'
import { useApp } from '../store'
import { useActions } from '../lib/actions'
import { CheckRow } from '../components/CheckRow'
import { Due } from '../components/Due'
import { IconExternal } from '../components/Icons'
import { RatchetRing } from '../components/RatchetRing'
import { Stamp } from '../components/Stamp'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { controlClass } from '../components/ui/Field'
import { Slider } from '../components/ui/Slider'
import { Sticker } from '../components/ui/Sticker'
import { coachPlan } from '../lib/coach'
import { applicationStatus, formatShortDate } from '../lib/dates'
import { analyse, simulate, statusText } from '../lib/intelligence'
import { STATUS_LABEL } from '../lib/lifecycle'
import { LV } from '../lib/options'

const WORD = { met: 'Met', unmet: 'Not met', unknown: 'Not checked' } as const

export default function Detail() {
  const { id } = useParams()
  const s = id ? scholarshipCatalog.get(id) : undefined
  const profile = useApp((st) => st.profile)
  const tracked = useApp((st) =>
    id ? st.apps.find((a) => a.id === id) : undefined,
  )
  const { save } = useActions()
  const [what, setWhat] = useState<{
    income: number | null
    pct: number | null
    level: string
  }>({ income: profile.income, pct: profile.pct, level: profile.level })

  const analysis = useMemo(() => (s ? analyse(s, profile) : null), [s, profile])

  if (!s || !analysis)
    return (
      <Card>
        <h1 className="text-2xl font-extrabold">Scholarship not found</h1>
        <ButtonLink to="/discover" className="mt-4">
          Back to scholarships
        </ButtonLink>
      </Card>
    )

  const m = analysis
  const availability = applicationStatus(s)
  const simulation = simulate(s, profile, what)
  const scenario = simulation.hypothetical
  const delta = scenario.score - m.score
  const changed = scenario.checks.filter(
    (c, i) => c.status !== m.checks[i].status,
  )
  const incMax = Math.max(1500000, (s.maxIncome ?? 0) * 2)
  const hasLevers = !!s.maxIncome || !!s.minPct
  const dirty =
    what.income !== profile.income ||
    what.pct !== profile.pct ||
    what.level !== profile.level
  const newlyRelevant = dirty
    ? scholarshipCatalog
        .discover(s.isSample ? 'sample' : 'real')
        .filter(
          (item) =>
            applicationStatus(item) !== 'closed' &&
            analyse(item, profile).status === 'not-eligible' &&
            analyse(item, { ...profile, ...what }).status !== 'not-eligible',
        )
    : []
  const coach = coachPlan(m.checks)

  return (
    <article className="mx-auto max-w-4xl">
      <Link
        to="/discover"
        className="inline-flex min-h-[44px] items-center font-bold underline underline-offset-2"
      >
        Back to all scholarships
      </Link>

      <Card className="relative mt-2">
        <Stamp id={s.id} />
        <div className="flex flex-wrap items-start gap-5">
          <RatchetRing value={m.score} size={104} />
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Sticker tone={s.isSample ? 'plain' : 'accent'} rotate={-2}>
                {s.isSample ? 'Sample' : 'Real'}
              </Sticker>
              <Badge tone={availability === 'open' ? 'accent' : 'paper'}>
                Application status: {availability}
              </Badge>
              <span className="text-xs font-bold text-muted">
                {s.lastVerified
                  ? `Official source checked ${s.lastVerified}`
                  : 'Sample record'}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
              {s.name}
            </h1>
            <p className="mt-1 text-muted">{s.provider}</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-head text-2xl font-extrabold">
                {s.benefits?.[0] ?? money(s.amount)}
              </span>
              <span className="text-sm text-muted">
                {s.deadline
                  ? `Closes ${formatShortDate(s.deadline)}`
                  : 'Deadline unknown'}
              </span>
              <Due d={s.deadline} />
            </p>
          </div>
        </div>

        <p className="mt-4">{s.desc}</p>

        <div className="mt-4 rounded-xl border-2 border-edge bg-paper p-3 text-sm">
          <p className="font-bold">
            Deadlines and rules change often. Confirm on the official site
            before applying.
          </p>
          {!s.isSample && (
            <p className="mt-1 text-muted">
              Renewal: {s.renewal ?? 'Not verified.'}{' '}
              {s.cycle ? `Cycle: ${s.cycle}.` : 'Current cycle not verified.'}
            </p>
          )}
        </div>

        {s.requirements?.length ? (
          <div className="mt-4">
            <p className="text-sm font-extrabold">
              Provider conditions to review
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
              {s.requirements.map((r) => (
                <li key={r.description}>
                  {r.description}{' '}
                  <a
                    href={r.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline"
                  >
                    Official source
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {tracked ? (
            <>
              <ButtonLink to="/tracker" variant="ghost">
                Open my tracker
              </ButtonLink>
              <Badge tone="paper" className="min-h-[44px] px-3 text-sm">
                Stage: {STATUS_LABEL[tracked.status]}
                {tracked.personalDeadline
                  ? ` · Personal target: ${formatShortDate(tracked.personalDeadline)}`
                  : ''}
              </Badge>
            </>
          ) : (
            <Button onClick={() => save(s)}>Add to my tracker</Button>
          )}
          {s.sourceUrl ? (
            <a
              href={s.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-edge bg-surface px-4 text-sm font-bold"
            >
              Check official page<span className="sr-only">: {s.name}</span>
              <IconExternal size={15} />
            </a>
          ) : (
            <span className="text-sm text-muted">
              No official source recorded.
            </span>
          )}
          {s.applicationUrl && (
            <a
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-edge bg-paper px-4 text-sm font-bold"
              href={s.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Application portal (availability unconfirmed)
              <IconExternal size={15} />
            </a>
          )}
        </div>
      </Card>

      <a
        href={`https://github.com/AKIB2005/frontend-arena/issues/new?title=${encodeURIComponent(`Outdated information: ${s.name}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 inline-flex min-h-[44px] items-center text-sm font-bold underline underline-offset-2"
      >
        Report outdated information
      </a>

      <section className="mt-8" aria-labelledby="el">
        <h2 id="el" className="section-title text-2xl font-extrabold">
          Do you qualify?
        </h2>
        <p className="mb-3 mt-1 text-muted">
          {statusText(analysis.status)}.{' '}
          {analysis.missing.length > 0
            ? `${analysis.missing.length} profile answer(s) are missing. `
            : ''}
          {analysis.unsupportedRequirements.length > 0
            ? 'Some provider requirements cannot be evaluated automatically. '
            : ''}
          {m.known
            ? `You meet ${m.met} of ${m.known} criteria we could check.`
            : 'Fill in your profile to see how you match.'}
        </p>
        <ul className="space-y-3">
          {m.checks.map((c) => (
            <CheckRow
              key={c.label}
              check={c}
              hint={
                c.status === 'unmet'
                  ? analysis.gaps.find((g) => g.label === c.label)?.action
                  : c.status === 'unknown'
                    ? c.label === 'Additional eligibility requirements'
                      ? 'Check the official source for complete requirements.'
                      : analysis.gaps.find((g) => g.label === c.label)?.action ?? 'Add this to your profile to check it.'
                    : undefined
              }
            />
          ))}
        </ul>
        {m.checks.some((c) => c.status === 'unknown') && (
          <ButtonLink to="/profile" variant="ghost" size="sm" className="mt-3">
            Update my profile
          </ButtonLink>
        )}
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {analysis.gaps.length > 0 && (
          <Card as="section">
            <h2 className="text-xl font-extrabold">
              Eligibility gaps and next actions
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {analysis.gaps.map((g) => (
                <li
                  key={g.label}
                  className="rounded-xl border-2 border-edge bg-paper p-3"
                >
                  <strong>
                    {g.kind === 'missing'
                      ? 'Missing information'
                      : g.kind === 'academic'
                        ? 'Academic requirement'
                        : g.kind === 'restriction'
                          ? 'Eligibility restriction'
                          : 'Provider verification'}
                    :
                  </strong>{' '}
                  {g.label}. {g.action}{' '}
                  {g.sourceUrl && (
                    <a
                      href={g.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold underline"
                    >
                      Official source
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card as="section" aria-labelledby="coach" className="fold-in h-fit">
          <Sticker tone="accent" rotate={-2} className="mb-3">
            Coach notes
          </Sticker>
          <h2 id="coach" className="section-title text-2xl font-extrabold">
            Your next best move
          </h2>
          <p className="mt-2 max-w-[65ch]">{coach.summary}</p>
          {coach.missing.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {coach.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {coach.missing.length > 0 && (
            <ButtonLink
              to="/profile"
              variant="ghost"
              size="sm"
              className="mt-4"
            >
              Update my profile
            </ButtonLink>
          )}
        </Card>
      </div>

      <Card as="section" aria-labelledby="what" className="mt-8">
        <Sticker tone="accent" rotate={2} className="mb-3">
          Just exploring
        </Sticker>
        <h2 id="what" className="section-title text-2xl font-extrabold">
          What would change my score?
        </h2>
        <p className="mb-4 mt-1 text-muted">
          Hypothetical scenarios only. Your saved profile stays unchanged; never
          submit inaccurate information.
        </p>
        <div className="mb-4 max-w-sm">
          <label htmlFor="sim-level" className="mb-1 block text-sm font-bold">
            Hypothetical study level
          </label>
          <select
            id="sim-level"
            className={controlClass}
            value={what.level}
            onChange={(e) => setWhat((w) => ({ ...w, level: e.target.value }))}
          >
            <option value="">Not set</option>
            {LV.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </div>
        {hasLevers ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {s.maxIncome ? (
              <Slider
                label="Family income per year"
                value={what.income ?? s.maxIncome}
                min={0}
                max={incMax}
                step={10000}
                onChange={(v) => setWhat((w) => ({ ...w, income: v }))}
                display={what.income === null ? 'Not set' : money(what.income)}
                hint={`Limit is ${money(s.maxIncome)}`}
              />
            ) : null}
            {s.minPct ? (
              <Slider
                label="Last exam percentage"
                value={what.pct ?? s.minPct}
                min={0}
                max={100}
                step={1}
                onChange={(v) => setWhat((w) => ({ ...w, pct: v }))}
                display={what.pct === null ? 'Not set' : `${what.pct}%`}
                hint={`Minimum is ${s.minPct}%`}
              />
            ) : null}
          </div>
        ) : (
          <p className="text-sm text-muted">
            No income or marks rule can be simulated from the information
            recorded for this scholarship.
          </p>
        )}
        <div
          className="mt-4 flex flex-wrap items-center gap-4 border-t-2 border-dashed border-edge pt-4"
          role="status"
        >
          <RatchetRing value={scenario.score} size={72} />
          <div className="min-w-0 flex-1">
            <p className="font-bold">
              Hypothetical suitability: {scenario.score}%
              {dirty && delta !== 0
                ? ` (${delta > 0 ? '+' : ''}${delta} from now)`
                : ''}
            </p>
            <p className="text-sm">
              Current: {statusText(analysis.status)}. Hypothetical:{' '}
              {statusText(scenario.status)}.
            </p>
            <p className="text-sm text-muted">
              Remaining gaps: {scenario.gaps.length}.{' '}
              {scenario.gaps.map((g) => g.label).join('; ')}
            </p>
            {newlyRelevant.length > 0 && (
              <p className="mt-1 text-sm">
                Newly relevant in this scenario:{' '}
                {newlyRelevant
                  .map(
                    (item) =>
                      `${item.name} (applications: ${applicationStatus(item)})`,
                  )
                  .join(', ')}
                . Other requirements may still be unknown.
              </p>
            )}
            {changed.length > 0 ? (
              <ul className="mt-1 list-disc pl-5 text-sm">
                {changed.map((c) => (
                  <li key={c.label}>
                    {c.label}:{' '}
                    {WORD[m.checks[scenario.checks.indexOf(c)].status]} to{' '}
                    {WORD[c.status]}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">
                No checks change yet. Try adjusting a control above.
              </p>
            )}
          </div>
          {dirty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setWhat({
                  income: profile.income,
                  pct: profile.pct,
                  level: profile.level,
                })
              }
            >
              Reset to my profile
            </Button>
          )}
        </div>
      </Card>

      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="dc">
          <h2 id="dc" className="section-title text-2xl font-extrabold">
            Documents to keep ready
          </h2>
          <ul className="mt-3 space-y-2">
            {!s.isSample && !s.documentsKnown && (
              <li className="rounded-xl border-2 border-dashed border-edge bg-paper p-3 text-sm text-muted">
                Document requirements not verified; check the official source.
              </li>
            )}
            {s.docs.map((d) => (
              <li
                key={d}
                className="rounded-xl border-2 border-edge bg-surface p-3 font-medium"
              >
                {d}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="sp">
          <h2 id="sp" className="section-title text-2xl font-extrabold">
            How to apply
          </h2>
          {!s.steps.length && (
            <p className="mt-3 text-muted">
              Application steps and current availability are not verified. Check
              the official source.
            </p>
          )}
          <ol className="relative ml-4 mt-3 space-y-4 border-l-2 border-edge pl-8">
            {s.steps.map((st, i) => (
              <li key={st} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[3.15rem] top-0 grid h-9 w-9 place-items-center rounded-lg border-2 border-edge bg-accent font-head font-extrabold text-on-accent"
                >
                  {i + 1}
                </span>
                <span className="block pt-1">{st}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  )
}
