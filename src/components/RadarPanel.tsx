import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { Sch } from '../data'
import type { Profile } from '../match'
import { buildOpportunityRadar, type RadarEntry } from '../lib/radar'
import { applicationStatus, formatShortDate } from '../lib/dates'
import { Card } from './ui/Card'
import { Sticker } from './ui/Sticker'

function RadarList({
  title,
  empty,
  entries,
  badgeText,
}: {
  title: string
  empty: string
  entries: RadarEntry[]
  badgeText: (e: RadarEntry) => string
}) {
  return (
    <Card as="section" className="h-full">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-extrabold">{title}</h3>
        <span className="rounded-lg border-2 border-edge bg-paper px-2 py-0.5 text-xs font-extrabold">
          {entries.length}
        </span>
      </div>
      {entries.length ? (
        <ul className="mt-3 space-y-3">
          {entries.slice(0, 4).map((entry) => (
            <li
              key={entry.s.id}
              className="rounded-xl border-2 border-edge bg-surface p-3 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <Link
                  to={`/s/${entry.s.id}`}
                  className="font-extrabold underline-offset-2 can-hover:hover:underline"
                >
                  {entry.s.name}
                </Link>
                <span className="rounded-md border-2 border-edge bg-accent px-2 py-0.5 text-xs font-extrabold text-on-accent">
                  {entry.analysis.score}%
                </span>
              </div>
              <p className="mt-1 text-xs font-bold text-accent-text">
                {badgeText(entry)}
              </p>
              {entry.gaps.length > 0 && (
                <p className="mt-1 text-xs text-muted">
                  Gap: {entry.gaps[0].label} — {entry.gaps[0].action}
                </p>
              )}
              {entry.s.deadline && (
                <p className="mt-1 text-xs text-muted">
                  Official closing date: {formatShortDate(entry.s.deadline)}
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">{empty}</p>
      )}
    </Card>
  )
}

export function RadarPanel({
  records,
  profile,
  preferences,
}: {
  records: readonly Sch[]
  profile: Profile
  preferences?: { field?: string; level?: string }
}) {
  const radar = useMemo(
    () => buildOpportunityRadar(records, profile, new Date(), preferences),
    [records, profile, preferences],
  )

  return (
    <section aria-labelledby="radar-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sticker tone="accent" rotate={-1}>
              Opportunity radar
            </Sticker>
            <h2 id="radar-heading" className="text-2xl font-extrabold">
              Availability & eligibility breakdown
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            Unknown application availability is never marked open. Closed schemes ({radar.excludedClosedCount}) are excluded from radar picks.
          </p>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <RadarList
          title="Verified open & eligible"
          entries={radar.verifiedReady}
          empty="No verified open scholarships meet every check yet."
          badgeText={() => 'Verified open · Eligible on known checks'}
        />
        <RadarList
          title="Requires official verification"
          entries={radar.needsVerification}
          empty="Nothing waiting on official verification in this filter."
          badgeText={(e) => {
            const avail = applicationStatus(e.s)
            if (avail === 'unknown')
              return 'Availability unknown — confirm on official page'
            if (avail === 'upcoming')
              return 'Opens later — not open yet'
            return 'Provider rules need manual confirmation'
          }}
        />
        <RadarList
          title="Missing profile info"
          entries={radar.profileGapMatches}
          empty="No profile-gap items pending here."
          badgeText={(e) =>
            `${e.analysis.missing.length} profile detail${e.analysis.missing.length === 1 ? '' : 's'} needed`
          }
        />
      </div>
    </section>
  )
}
