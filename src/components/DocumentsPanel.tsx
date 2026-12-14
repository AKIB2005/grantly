import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { DATA, type Sch } from '../data'
import { useApp, type App as TrackedApp, type DocStatus } from '../store'
import { summarizeDocumentReadiness } from '../lib/documents'
import { listRow, SPRING, useMotion } from '../lib/motion'
import { useUI } from '../lib/ui-store'
import { cn } from '../lib/utils'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { controlClass } from './ui/Field'

const STATUS_OPTIONS: { value: DocStatus; label: string }[] = [
  { value: 'ready', label: 'Ready' },
  { value: 'pending', label: 'Pending' },
  { value: 'not-applicable', label: 'Not applicable' },
]

export function DocumentsPanel({
  items,
}: {
  items: { a: TrackedApp; s: Sch }[]
}) {
  const apps = useApp((st) => st.apps)
  const docReadiness = useApp((st) => st.docReadiness)
  const setDocReadiness = useApp.getState().setDocReadiness
  const toast = useUI((st) => st.toast)
  const { reduce, tr } = useMotion()
  const [newDoc, setNewDoc] = useState('')
  const [filter, setFilter] = useState<'all' | 'missing'>('all')

  const summary = useMemo(
    () => summarizeDocumentReadiness(apps, DATA, docReadiness),
    [apps, docReadiness],
  )

  const shownRows = useMemo(
    () =>
      filter === 'missing'
        ? summary.rows.filter((r) => r.missingFor.length > 0)
        : summary.rows,
    [summary.rows, filter],
  )

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newDoc.trim()
    if (!clean) return
    setDocReadiness(clean, 'pending')
    setNewDoc('')
    toast(`Added "${clean}" to reusable documents`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="section-title text-2xl font-extrabold">
            Document readiness centre
          </h2>
          <p className="mt-1 text-sm text-muted">
            Reusable checklist across your saved applications. Readiness metadata only — Grantly never uploads or stores document files.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={filter === 'all' ? 'primary' : 'ghost'}
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
          >
            All ({summary.rows.length})
          </Button>
          <Button
            size="sm"
            variant={filter === 'missing' ? 'primary' : 'ghost'}
            onClick={() => setFilter('missing')}
            aria-pressed={filter === 'missing'}
          >
            Missing across saved ({summary.missingAcrossApps.length})
          </Button>
        </div>
      </div>

      {summary.missingAcrossApps.length > 0 && (
        <Card as="section" aria-labelledby="missing-docs-heading" className="bg-paper">
          <h3 id="missing-docs-heading" className="text-lg font-extrabold">
            Missing documents blocking active applications
          </h3>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {summary.missingAcrossApps.map((m) => (
              <li
                key={m.doc}
                className="rounded-xl border-2 border-edge bg-surface p-3 text-sm"
              >
                <p className="font-extrabold">{m.doc}</p>
                <p className="text-muted">
                  Needed for {m.apps.length} application{m.apps.length === 1 ? '' : 's'}:{' '}
                  {m.apps.map((a) => a.name).join(', ')}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {summary.unverifiedApps.length > 0 && (
        <Card as="section" className="border-dashed">
          <h3 className="text-base font-extrabold">
            Document requirements unverified
          </h3>
          <p className="mt-1 text-sm text-muted">
            Official document lists are not confirmed for:{' '}
            {summary.unverifiedApps.map((s, idx) => (
              <span key={s.id}>
                {idx > 0 ? ', ' : ''}
                <Link to={`/s/${s.id}`} className="font-bold underline">
                  {s.name}
                </Link>
              </span>
            ))}
            . Check their official pages before gathering paperwork.
          </p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card as="section" aria-labelledby="reusable-docs-heading">
          <h3 id="reusable-docs-heading" className="text-lg font-extrabold">
            Reusable document states
          </h3>
          {shownRows.length ? (
            <ul className="mt-4 space-y-3">
              <AnimatePresence initial={false}>
                {shownRows.map((row) => (
                  <motion.li
                    key={row.name}
                    layout
                    variants={listRow}
                    initial={reduce ? false : 'hidden'}
                    animate="show"
                    exit={reduce ? undefined : 'exit'}
                    transition={tr(SPRING.snappy)}
                    className="rounded-xl border-2 border-edge bg-surface p-3"
                  >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">{row.name}</p>
                      <p className="text-xs text-muted">
                        {row.neededBy.length > 0
                          ? `Required by ${row.neededBy.length} active application${row.neededBy.length === 1 ? '' : 's'}`
                          : 'Saved in personal checklist'}
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Readiness status for ${row.name}`}
                      className="flex flex-wrap gap-1.5"
                    >
                      {STATUS_OPTIONS.map((opt) => {
                        const active = row.globalStatus === opt.value
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setDocReadiness(row.name, opt.value)}
                            className={cn(
                              'min-h-[44px] rounded-xl border-2 border-edge px-3 text-xs font-bold transition-[transform,background-color] duration-150 active:scale-[0.97]',
                              active
                                ? opt.value === 'ready'
                                  ? 'bg-accent text-on-accent'
                                  : opt.value === 'not-applicable'
                                    ? 'bg-fill-ink text-on-ink'
                                    : 'bg-paper text-fg'
                                : 'bg-surface text-fg',
                            )}
                          >
                            {opt.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                  <div className="mt-2">
                    <label
                      htmlFor={`doc-note-${row.name}`}
                      className="sr-only"
                    >
                      Readiness note for {row.name}
                    </label>
                    <input
                      id={`doc-note-${row.name}`}
                      type="text"
                      value={row.note ?? ''}
                      onChange={(e) =>
                        setDocReadiness(row.name, row.globalStatus, e.target.value)
                      }
                      placeholder="Optional note (e.g. valid until March, renewed at tehsil)"
                      className="min-h-[44px] w-full rounded-xl border-2 border-edge bg-paper px-3 text-sm text-fg placeholder:text-muted"
                    />
                  </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">
              {items.length === 0
                ? 'Track a scholarship or add a document on the right to start your reusable checklist.'
                : 'No missing documents right now.'}
            </p>
          )}
        </Card>

        <Card as="section" aria-labelledby="add-doc-heading" className="h-fit">
          <h3 id="add-doc-heading" className="text-lg font-extrabold">
            Add reusable document
          </h3>
          <p className="mt-1 text-sm text-muted">
            Store status metadata only (for example, Income certificate or Bonafide letter).
          </p>
          <form onSubmit={handleAddDoc} className="mt-3 space-y-3">
            <div>
              <label htmlFor="new-doc-name" className="mb-1 block text-sm font-bold">
                Document name
              </label>
              <input
                id="new-doc-name"
                type="text"
                value={newDoc}
                onChange={(e) => setNewDoc(e.target.value)}
                placeholder="e.g. Bonafide certificate"
                className={controlClass}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={!newDoc.trim()}>
              Add to checklist
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
