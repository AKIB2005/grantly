import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { REAL, SAMPLE } from '../data'
import { emptyProfile, match, money } from '../match'
import { ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Slider } from '../components/ui/Slider'
import { Sticker } from '../components/ui/Sticker'
import { RatchetRing } from '../components/RatchetRing'
import {
  IconBackup,
  IconCalendar,
  IconDocs,
  IconRadar,
  IconShield,
  IconWallet,
} from '../components/Icons'
import { DEMO_PROFILE, useApp } from '../store'
import {
  chipPop,
  heroBlock,
  heroStagger,
  SPRING,
  TACTILE_CARD_CLASS,
  useMotion,
} from '../lib/motion'
import { cn } from '../lib/utils'
import { AnimatedHeadline } from '../components/AnimatedHeadline'

const DEMO_SAMPLES = SAMPLE.slice(0, 5)
const CAPABILITIES = [
  {
    icon: IconRadar,
    title: 'Honest eligibility checks',
    text: 'Separates rules you meet, criteria you miss, and details left blank — unknown profile answers are never penalized.',
  },
  {
    icon: IconCalendar,
    title: 'Planner & .ics calendar',
    text: 'Tracks 8 lifecycle stages and keeps official deadlines separate from your earlier personal target dates.',
  },
  {
    icon: IconDocs,
    title: 'Reusable document checklist',
    text: 'Marks certificates ready, pending, or not applicable once across applications — metadata only, never uploading files.',
  },
  {
    icon: IconWallet,
    title: 'Overlap-aware funding view',
    text: 'Keeps confirmed awards separate from active potential, leaves unknown amounts unquantified, and avoids double-counting.',
  },
]

const STEPS = [
  {
    n: '1',
    title: 'Tell us about you',
    text: 'Four short steps. Skip anything you are not sure about.',
    r: -2,
  },
  {
    n: '2',
    title: 'See your match',
    text: 'Every scheme separates verified rules, eligibility gaps, and items needing official confirmation.',
    r: 1,
  },
  {
    n: '3',
    title: 'Plan & export locally',
    text: 'Manage readiness, target dates, renewals, and JSON backups completely inside your browser.',
    r: -1,
  },
]

export default function Home() {
  const navigate = useNavigate()
  const setProfile = useApp((s) => s.setProfile)
  const [income, setIncome] = useState(350000)
  const [pct, setPct] = useState(72)
  const [minority, setMinority] = useState(true)
  const [woman, setWoman] = useState(false)
  const [touched, setTouched] = useState(false)
  const [paused, setPaused] = useState(false)
  const [deltas, setDeltas] = useState<Record<string, number>>({})
  const previous = useRef(new Map<string, number>())
  const { reduce } = useMotion()

  const profile = useMemo(
    () => ({
      ...emptyProfile,
      level: 'Undergraduate',
      field: 'Science',
      cat: minority ? 'Minority' : 'General',
      gender: woman ? ('f' as const) : ('' as const),
      income,
      pct,
    }),
    [income, pct, minority, woman],
  )

  const ranked = useMemo(
    () =>
      DEMO_SAMPLES.map((s) => ({ s, m: match(s, profile) })).sort(
        (a, b) =>
          (a.m.eligibility === 'not-eligible' ? 1 : 0) -
            (b.m.eligibility === 'not-eligible' ? 1 : 0) ||
          b.m.score - a.m.score,
      ),
    [profile],
  )
  const top = ranked[0]

  useEffect(() => {
    const next = Object.fromEntries(
      ranked.flatMap(({ s, m }) => {
        const old = previous.current.get(s.id)
        return old === undefined || old === m.score
          ? []
          : [[s.id, m.score - old]]
      }),
    )
    previous.current = new Map(ranked.map(({ s, m }) => [s.id, m.score]))
    if (Object.keys(next).length) {
      setDeltas(next)
      const timer = window.setTimeout(() => setDeltas({}), 700)
      return () => window.clearTimeout(timer)
    }
  }, [ranked])

  useEffect(() => {
    if (reduce || touched || paused) return
    const timer = window.setInterval(() => {
      setIncome((value) => (value >= 750000 ? 250000 : value + 100000))
    }, 2500)
    return () => window.clearInterval(timer)
  }, [reduce, touched, paused])

  const touch = () => setTouched(true)

  return (
    <>
      <section
        className="hero-grid grid items-start gap-10 border-y-2 border-edge px-1 py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
        aria-labelledby="hero"
      >
        <motion.div
          variants={heroStagger}
          initial={reduce ? false : 'hidden'}
          animate="show"
        >
          <motion.div
            variants={heroBlock}
            className="mb-5 flex flex-wrap items-center gap-2"
          >
            <Sticker tone="accent" rotate={-2}>
              Live match lab
            </Sticker>
            <Badge tone="paper">
              {REAL.length} official schemes · {SAMPLE.length} demo examples
            </Badge>
          </motion.div>
          <h1
            id="hero"
            className="text-5xl font-extrabold leading-[1.03] sm:text-6xl"
          >
            <AnimatedHeadline text="See which scholarships you can actually win." />
          </h1>
          <motion.p
            variants={heroBlock}
            className="mt-5 max-w-xl text-lg text-muted"
          >
            Tell us a little about you. Grantly checks stated criteria, flags missing information honestly, and organizes your deadlines, documents, and funding locally.
          </motion.p>
          <motion.div variants={heroBlock} className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to="/onboarding" variant="primary" className="shine">
              Build my profile
            </ButtonLink>
            <ButtonLink to="/discover" variant="ghost">
              Browse scholarships
            </ButtonLink>
            <button
              type="button"
              className="min-h-[44px] rounded-xl border-2 border-edge bg-paper px-4 text-sm font-bold text-fg shadow-hard-sm transition-transform duration-150 can-hover:hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none"
              onClick={() => {
                setProfile(DEMO_PROFILE)
                navigate('/discover')
              }}
            >
              Try demo profile
            </button>
          </motion.div>
          <motion.p
            variants={heroBlock}
            className="mt-4 flex items-center gap-2 text-xs text-muted"
          >
            <IconShield size={16} />
            Local-first workspace: no account required, exportable anytime via JSON backup.
          </motion.p>
        </motion.div>

        <Card
          as="section"
          aria-labelledby="sample"
          className="relative overflow-hidden bg-paper"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="max-w-xl">
              <h2 id="sample" className="section-title text-2xl font-extrabold">
                Watch your shortlist re-rank
              </h2>
              <p className="mt-1 text-sm text-muted">
                Using sample data below so you can test eligibility levers safely.
              </p>
            </div>
            <Sticker tone="accent" rotate={2} className="shrink-0">
              Interactive demo
            </Sticker>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(12rem,0.8fr)_minmax(0,1.2fr)]">
            <div
              className="grid content-start gap-3"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <Slider
                label="Family income per year"
                value={income}
                min={100000}
                max={900000}
                step={10000}
                onChange={(v) => {
                  touch()
                  setIncome(v)
                }}
                display={money(income)}
              />
              <Slider
                label="Last exam percentage"
                value={pct}
                min={30}
                max={100}
                step={1}
                onChange={(v) => {
                  touch()
                  setPct(v)
                }}
                display={`${pct}%`}
              />
              <div className="flex flex-wrap gap-2" aria-label="Category">
                {['Minority', 'General'].map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => {
                      touch()
                      setMinority(category === 'Minority')
                    }}
                    aria-pressed={minority === (category === 'Minority')}
                    className="min-h-[44px] rounded-xl border-2 border-edge bg-surface px-3 font-bold shadow-hard-sm aria-pressed:bg-accent aria-pressed:text-on-accent"
                  >
                    {category}
                  </button>
                ))}
              </div>
              <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
                <input
                  type="checkbox"
                  className="h-6 w-6 shrink-0 accent-accent"
                  checked={woman}
                  onChange={(e) => {
                    touch()
                    setWoman(e.target.checked)
                  }}
                />
                Woman applicant
              </label>
              <p className="text-xs text-muted">
                {touched
                  ? 'Autoplay paused — you are in control.'
                  : 'Autoplay gently nudges income until you touch a control.'}
              </p>
            </div>
            <div>
              <p className="sr-only" aria-live="polite">
                {top.s.name} leads this demo shortlist at {top.m.score} percent.
                Check eligibility separately.
              </p>
              <ul className="grid gap-3" aria-label="Live ranked scholarships">
                <AnimatePresence initial={false}>
                  {ranked.map(({ s, m }, index) => (
                    <motion.li
                      key={s.id}
                      custom={index}
                      layout
                      layoutId={`home-${s.id}`}
                      transition={reduce ? { duration: 0 } : SPRING.soft}
                      className="pop-in relative isolate flex items-center gap-3 rounded-xl border-2 border-edge bg-surface p-3 text-fg shadow-hard-sm"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-edge bg-fill-ink font-head font-extrabold text-on-ink">
                        #{index + 1}
                      </span>
                      <RatchetRing value={m.score} size={58} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold">{s.name}</p>
                        <p className="text-sm text-muted">
                          {money(s.amount)} ·{' '}
                          {m.eligibility === 'not-eligible'
                            ? 'Requirement not met'
                            : m.eligibility === 'unknown'
                              ? 'More information needed'
                              : m.score >= 70
                                ? 'Strong'
                                : m.score >= 40
                                  ? 'Partial'
                                  : 'Weak'}
                        </p>
                      </div>
                      {index === 0 && m.eligibility === 'eligible' && (
                        <motion.span
                          variants={chipPop}
                          initial={reduce ? false : 'hidden'}
                          animate="show"
                          className="hidden sm:inline-block"
                        >
                          <Sticker tone="accent" rotate={1}>
                            Best match
                          </Sticker>
                        </motion.span>
                      )}
                      {deltas[s.id] !== undefined && (
                        <motion.span
                          initial={reduce ? false : { opacity: 0, y: 4, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0 }}
                          transition={reduce ? { duration: 0 } : SPRING.snappy}
                          className="absolute right-3 top-1 text-sm font-extrabold text-accent-text"
                        >
                          {deltas[s.id] > 0 ? '+' : ''}
                          {deltas[s.id]}
                        </motion.span>
                      )}
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>
          </div>
        </Card>
      </section>

      <section aria-labelledby="capabilities" className="mt-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="capabilities" className="section-title text-3xl font-extrabold">
              Built for clarity, not guesswork
            </h2>
            <p className="mt-2 max-w-2xl text-muted">
              Every capability below runs locally right now with transparent logic and zero fabricated scholarship claims.
            </p>
          </div>
          <Badge tone="paper">
            <IconBackup size={14} /> Offline-ready JSON backup
          </Badge>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {CAPABILITIES.map(({ icon: Icon, title, text }) => (
            <Card key={title} className={cn('flex items-start gap-4', TACTILE_CARD_CLASS)}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-edge bg-accent text-on-accent shadow-hard-sm">
                <Icon size={20} />
              </span>
              <div className="min-w-0">
                <h3 className="text-lg font-extrabold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="how" className="mt-16">
        <h2 id="how" className="section-title mb-6 text-3xl font-extrabold">
          How Grantly helps
        </h2>
        <ol className="grid gap-5 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n}>
              <Card className="h-full">
                <Sticker tone="accent" rotate={s.r} className="mb-3">
                  Step {s.n}
                </Sticker>
                <h3 className="text-xl font-extrabold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <Card as="section" aria-labelledby="scope" className="mt-16 bg-paper">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <Badge tone="ink">Working today</Badge>
            <h2 id="scope" className="mt-2 text-2xl font-extrabold">
              Local workspace & verified rules
            </h2>
            <p className="mt-2 text-sm text-muted">
              Profile matching, opportunity radar, 8-stage application lifecycle, reusable document checklist, funding overlap protection, `.ics` export, and JSON backup/restore all run locally on your device.
            </p>
          </div>
          <div>
            <Badge tone="plain">Honest boundaries</Badge>
            <h3 className="mt-2 text-lg font-extrabold">
              What stays manual by design
            </h3>
            <p className="mt-2 text-sm text-muted">
              Grantly does not sync to cloud accounts or auto-submit applications. When an official scheme page omits a current closing date or numeric amount, it is marked unknown so you can verify directly before applying.
            </p>
          </div>
        </div>
      </Card>
    </>
  )
}
