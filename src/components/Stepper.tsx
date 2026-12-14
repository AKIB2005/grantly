import { LayoutGroup, motion } from 'framer-motion'
import { Link, useLocation } from 'react-router-dom'
import { DATA } from '../data'
import { useApp } from '../store'
import { isPreSubmitStatus } from '../lib/lifecycle'
import { SPRING, useMotion } from '../lib/motion'
import { cn } from '../lib/utils'

/** Which journey stage the person is in, from the route and how far the profile is filled in. */
export function useStage(): number {
  const { pathname } = useLocation()
  const started = useApp((s) => s.profile.level !== '')
  if (pathname.startsWith('/onboarding') || pathname.startsWith('/profile'))
    return 0
  if (pathname.startsWith('/s/')) return 2
  if (pathname.startsWith('/tracker')) return 3
  if (pathname === '/') return started ? 1 : 0
  return 1
}

export function Stepper() {
  const stage = useStage()
  const apps = useApp((s) => s.apps)
  const level = useApp((s) => s.profile.level)
  const { reduce, tr } = useMotion()

  const next = apps
    .filter((a) => isPreSubmitStatus(a.status))
    .map((a) => DATA.find((s) => s.id === a.id))
    .filter((s): s is NonNullable<typeof s> => !!s)
    .sort((a, b) =>
      (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31'),
    )[0]

  const steps = [
    { label: 'Profile', to: level ? '/profile' : '/onboarding' },
    { label: 'Discover', to: '/discover' },
    { label: 'Apply', to: next ? `/s/${next.id}` : '/discover' },
    { label: 'Track', to: '/tracker' },
  ]

  return (
    <nav aria-label="Your journey">
      <LayoutGroup id="journey-stepper">
        <ol className="flex gap-2">
          {steps.map((st, i) => {
            const current = i === stage
            const done = i < stage
            return (
              <li
                key={st.label}
                className={cn(
                  'min-w-0',
                  current ? 'flex-[2] sm:flex-1' : 'flex-1',
                )}
              >
                <Link
                  to={st.to}
                  aria-current={current ? 'step' : undefined}
                  className={cn(
                    'relative flex min-h-[44px] items-center justify-center gap-2 rounded-xl border-2 border-edge px-2 text-sm font-bold transition-transform duration-150 active:translate-y-0.5',
                    current
                      ? 'bg-accent text-on-accent shadow-hard-sm'
                      : 'bg-surface text-fg can-hover:hover:-translate-y-0.5',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 border-edge text-xs transition-colors duration-150',
                      done
                        ? 'bg-accent text-on-accent'
                        : current
                          ? 'bg-fill-ink text-on-ink'
                          : 'bg-surface',
                    )}
                  >
                    {done ? '✓' : i + 1}
                  </span>
                  <span
                    className={cn(
                      'truncate',
                      !current && 'sr-only sm:not-sr-only',
                    )}
                  >
                    {st.label}
                  </span>
                  {st.label === 'Track' && apps.length > 0 && (
                    <motion.span
                      key={apps.length}
                      initial={reduce ? false : { scale: 0.8 }}
                      animate={{ scale: 1 }}
                      transition={tr(SPRING.snappy)}
                      className="rounded-md border-2 border-edge bg-accent px-1.5 text-xs text-on-accent"
                    >
                      {apps.length}
                      <span className="sr-only"> saved</span>
                    </motion.span>
                  )}
                  {done && <span className="sr-only">, done</span>}
                  {current && (
                    <motion.span
                      layoutId="stepper-active-bar"
                      aria-hidden="true"
                      transition={tr(SPRING.snappy)}
                      className="pointer-events-none absolute -bottom-[6px] left-1/4 right-1/4 h-1 rounded-full bg-accent"
                    />
                  )}
                </Link>
              </li>
            )
          })}
        </ol>
      </LayoutGroup>
    </nav>
  )
}
