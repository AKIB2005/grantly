import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DATA, type Sch } from '../data'
import { money } from '../match'
import { useApp, type App as TrackedApp } from '../store'
import { calculateFundingOverview } from '../lib/funding'
import { useCountUp } from '../lib/hooks'
import { isActiveStatus } from '../lib/lifecycle'
import { Card } from './ui/Card'
import { controlClass } from './ui/Field'
import { SegmentedMeter } from './SegmentedMeter'

export function FundingPanel({
  items,
}: {
  items: { a: TrackedApp; s: Sch }[]
}) {
  const apps = useApp((st) => st.apps)
  const profile = useApp((s) => s.profile)
  const annualExpense = useApp((st) => st.annualExpense)
  const { setAnnualExpense, setAwardedAmount, setExclusiveGroup } = useApp.getState()

  const overview = useMemo(
    () => calculateFundingOverview(apps, DATA, annualExpense, profile),
    [apps, annualExpense, profile],
  )
  const shownConfirmed = useCountUp(overview.confirmedTotal)
  const shownPotential = useCountUp(overview.potentialCombinableTotal)

  const awardedItems = items.filter((i) => i.a.status === 'awarded')
  const activeItems = items.filter((i) => isActiveStatus(i.a.status))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="section-title text-2xl font-extrabold">
          Funding overview
        </h2>
        <p className="mt-1 text-sm text-muted">
          Confirmed awards are kept separate from active potential funding. Unknown funding amounts are listed separately and incompatible scholarships are not double-counted.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        <Card className="bg-fill-ink text-on-ink">
          <p className="text-sm font-bold">Confirmed awards</p>
          <p
            className="odometer mt-2 font-head text-4xl font-extrabold"
            aria-label={money(overview.confirmedTotal)}
          >
            {money(shownConfirmed)}
          </p>
          <p className="mt-2 text-sm">
            Across {overview.confirmedNumericCount} awarded scholarship
            {overview.confirmedNumericCount === 1 ? '' : 's'} with numeric amount.
            {overview.confirmedUnknownItems.length > 0 &&
              ` Plus ${overview.confirmedUnknownItems.length} awarded with unspecified amount.`}
          </p>
        </Card>

        <Card>
          <p className="text-sm text-muted">Combinable active potential</p>
          <p
            className="odometer mt-2 font-head text-4xl font-extrabold"
            aria-label={money(overview.potentialCombinableTotal)}
          >
            {money(shownPotential)}
          </p>
          <p className="mt-2 text-sm text-muted">
            {overview.excludedOverlapAmount > 0
              ? `Excludes ${money(overview.excludedOverlapAmount)} from overlapping or incompatible scholarships (raw sum: ${money(overview.potentialRawTotal)}).`
              : `Across ${overview.potentialNumericCount} active numeric scholarship${overview.potentialNumericCount === 1 ? '' : 's'}.`}
          </p>
        </Card>

        <Card>
          <p className="text-sm text-muted">Unknown numeric amounts</p>
          <p className="mt-2 font-head text-4xl font-extrabold">
            {overview.potentialUnknownItems.length +
              overview.confirmedUnknownItems.length}
          </p>
          <p className="mt-2 text-sm text-muted">
            Not added to ₹ totals so estimates stay honest until official award amounts are confirmed.
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card as="section" aria-labelledby="expense-gap-heading">
          <h3 id="expense-gap-heading" className="text-lg font-extrabold">
            Optional annual expense & funding gap
          </h3>
          <p className="mt-1 text-sm text-muted">
            Enter your estimated yearly tuition and study expense to see how confirmed awards compare. Leave blank if you prefer not to calculate a gap.
          </p>
          <div className="mt-4 max-w-sm">
            <label htmlFor="annual-expense" className="mb-1 block text-sm font-bold">
              Annual education expense (₹, optional)
            </label>
            <input
              id="annual-expense"
              type="number"
              min={0}
              inputMode="numeric"
              value={annualExpense ?? ''}
              onChange={(e) =>
                setAnnualExpense(
                  e.target.value === '' ? null : Number(e.target.value),
                )
              }
              placeholder="e.g. 120000"
              className={controlClass}
            />
          </div>
          {overview.annualExpense !== null && overview.confirmedGap !== null && (
            <div className="mt-4 space-y-3 rounded-xl border-2 border-edge bg-paper p-4">
              <div>
                <p className="text-xs font-bold text-muted">
                  Gap after confirmed awards
                </p>
                <p className="font-head text-2xl font-extrabold">
                  {money(overview.confirmedGap)}
                </p>
              </div>
              <SegmentedMeter
                value={Math.min(overview.confirmedTotal, overview.annualExpense)}
                max={overview.annualExpense || 1}
                segments={10}
                label={`Confirmed awards cover ${money(overview.confirmedTotal)} of ${money(overview.annualExpense)}`}
              />
              {overview.projectedGap !== null && (
                <p className="text-sm">
                  <span className="font-bold">Projected gap with combinable potential:</span>{' '}
                  {money(overview.projectedGap)}
                  {(overview.potentialUnknownItems.length > 0 ||
                    overview.confirmedUnknownItems.length > 0) &&
                    ' (unquantified benefits may reduce this further)'}
                </p>
              )}
            </div>
          )}
        </Card>

        <Card as="section" aria-labelledby="unknown-funding-heading">
          <h3 id="unknown-funding-heading" className="text-lg font-extrabold">
            Unquantified & official guidance benefits
          </h3>
          {overview.confirmedUnknownItems.length +
            overview.potentialUnknownItems.length >
          0 ? (
            <ul className="mt-3 space-y-2 text-sm">
              {[
                ...overview.confirmedUnknownItems.map((u) => ({
                  ...u,
                  tag: 'Awarded (amount unentered)',
                })),
                ...overview.potentialUnknownItems.map((u) => ({
                  ...u,
                  tag: 'Potential (amount unspecified)',
                })),
              ].map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border-2 border-edge bg-surface p-3"
                >
                  <p className="font-extrabold">
                    <Link to={`/s/${item.id}`} className="underline">
                      {item.name}
                    </Link>{' '}
                    <span className="text-xs font-bold text-muted">
                      · {item.tag}
                    </span>
                  </p>
                  <p className="mt-1 text-muted">
                    {item.benefits[0] ?? 'Numeric benefit not confirmed in official record.'}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">
              All currently tracked active or awarded items have a numeric amount entered.
            </p>
          )}
        </Card>
      </div>

      {(awardedItems.length > 0 || activeItems.length > 0) && (
        <Card as="section" aria-labelledby="conflicts-heading">
          <h3 id="conflicts-heading" className="text-lg font-extrabold">
            Compatibility & confirmed award amounts
          </h3>
          {overview.conflicts.length > 0 && (
            <ul className="mt-3 space-y-2 rounded-xl border-2 border-edge bg-paper p-3 text-sm">
              {overview.conflicts.map((c, idx) => (
                <li key={`${c.aId}-${c.bId}-${idx}`}>
                  <span className="font-bold">{c.aName}</span> and{' '}
                  <span className="font-bold">{c.bName}</span>: {c.reason}. Only the higher compatible benefit is counted in potential total.
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-3">
            {[...awardedItems, ...activeItems].map(({ a, s }) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-edge bg-surface p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{s.name}</p>
                  <p className="text-xs text-muted">
                    Listed amount: {money(s.amount)}
                  </p>
                </div>
                {a.status === 'awarded' && (
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`awarded-amt-${s.id}`}
                      className="text-xs font-bold"
                    >
                      Confirmed award (₹)
                    </label>
                    <input
                      id={`awarded-amt-${s.id}`}
                      type="number"
                      min={0}
                      value={a.awardedAmount ?? ''}
                      onChange={(e) =>
                        setAwardedAmount(
                          s.id,
                          e.target.value === '' ? null : Number(e.target.value),
                        )
                      }
                      placeholder={s.amount !== null ? String(s.amount) : 'Enter ₹'}
                      className="min-h-[44px] w-32 rounded-xl border-2 border-edge bg-surface px-2.5 text-sm text-fg"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <label
                    htmlFor={`conflict-grp-${s.id}`}
                    className="text-xs font-bold"
                  >
                    Exclusivity group
                  </label>
                  <input
                    id={`conflict-grp-${s.id}`}
                    type="text"
                    value={a.exclusiveGroup ?? ''}
                    onChange={(e) => setExclusiveGroup(s.id, e.target.value)}
                    placeholder="e.g. govt-pg"
                    className="min-h-[44px] w-32 rounded-xl border-2 border-edge bg-surface px-2.5 text-sm text-fg"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
