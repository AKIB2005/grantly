import { useReducedMotion, type Transition, type Variants } from 'framer-motion'
import { useUI } from './ui-store'

/** Consistent, crisp motion durations (in seconds). */
export const MAX = 0.45
export const DUR = { fast: 0.16, base: 0.28, slow: 0.4 } as const
export const EASE = {
  standard: [0.2, 0.8, 0.2, 1] as const,
  enter: [0.16, 1, 0.3, 1] as const,
  exit: [0.7, 0, 0.84, 0] as const,
}
export const SPRING = {
  snappy: { type: 'spring' as const, stiffness: 520, damping: 36, mass: 0.7 },
  soft: { type: 'spring' as const, stiffness: 300, damping: 28, mass: 0.8 },
  bouncy: { type: 'spring' as const, stiffness: 420, damping: 24, mass: 0.65 },
}

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  show: (i: number) => ({
    opacity: 1,
    scale: 1,
    transition: { ...SPRING.snappy, delay: Math.min(i, 6) * 0.03 },
  }),
}

export const foldIn: Variants = {
  hidden: { opacity: 0, rotateX: -24 },
  show: {
    opacity: 1,
    rotateX: 0,
    transition: { duration: DUR.base, ease: EASE.enter },
  },
}

const instant: Transition = { duration: 0 }

/** Returns reduced-motion flag plus a helper that zeroes transitions when motion is off. */
export function useMotion() {
  const system = !!useReducedMotion()
  const chosen = useUI((s) => s.reduceMotion)
  const reduce = chosen ?? system
  const tr = (t: Transition): Transition => (reduce ? instant : t)
  return { reduce, tr }
}

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DUR.base, ease: EASE.standard } },
  exit: { opacity: 0, transition: { duration: DUR.fast, ease: EASE.exit } },
}

export const slideRight: Variants = {
  hidden: { x: '100%' },
  show: { x: 0, transition: { duration: DUR.base, ease: EASE.enter } },
  exit: { x: '100%', transition: { duration: DUR.fast, ease: EASE.exit } },
}

export const slideUp: Variants = {
  hidden: { y: '100%', opacity: 0 },
  show: { y: 0, opacity: 1, transition: { duration: DUR.base, ease: EASE.enter } },
  exit: { y: '100%', opacity: 0, transition: { duration: DUR.fast, ease: EASE.exit } },
}

export const stepSlide: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: 20 * dir }),
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: DUR.base, ease: EASE.enter },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -20 * dir,
    transition: { duration: DUR.fast, ease: EASE.exit },
  }),
}

/** Punch-in used by checklists: crisp transform/opacity arrival. */
export const punchIn: Variants = {
  hidden: { opacity: 0, scale: 0.94, x: -6 },
  show: (i: number) => ({
    opacity: 1,
    scale: 1,
    x: 0,
    transition: {
      delay: Math.min(i, 6) * 0.05,
      duration: DUR.fast,
      ease: EASE.enter,
    },
  }),
}

/** Wipe panel keyframes: crisp sweep on route change. */
export const WIPE = {
  x: ['-100%', '0%', '100%'],
  times: [0, 0.5, 1],
  duration: DUR.base,
}

/** Page enter: non-blocking GPU slide + fade. */
export const pageEnter: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE.enter } },
}

/** Parent that staggers its children quickly without delaying interaction. */
export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.02 } },
}

export const heroStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
}

export const heroBlock: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.base, ease: EASE.enter } },
}

/** Word-by-word headline reveal. */
export const wordIn: Variants = {
  hidden: { opacity: 0, y: '0.45em', rotate: 1.5 },
  show: { opacity: 1, y: 0, rotate: 0, transition: SPRING.snappy },
}

/** Reusable panel disclosure (GPU transform/opacity only). */
export const panelReveal: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.fast, ease: EASE.enter } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.12, ease: EASE.exit } },
}

export const tabContent: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.fast, ease: EASE.enter } },
  exit: { opacity: 0, y: -4, transition: { duration: 0.1, ease: EASE.exit } },
}

export const listRow: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.fast, ease: EASE.enter } },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.12, ease: EASE.exit } },
}

export const chipPop: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  show: { opacity: 1, scale: 1, transition: SPRING.snappy },
  exit: { opacity: 0, scale: 0.88, transition: { duration: 0.1 } },
}

export const TACTILE_CARD_CLASS =
  'transition-[transform,box-shadow,border-color] duration-150 ease-out can-hover:hover:-translate-y-0.5 focus-within:-translate-y-0.5'
