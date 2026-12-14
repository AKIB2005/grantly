import { useReducedMotion, type Transition, type Variants } from 'framer-motion'
import { useUI } from './ui-store'

/** Longest single animation, in seconds. Raised so motion is clearly visible by default. */
export const MAX = 0.7
export const DUR = { fast: 0.18, base: 0.35, slow: 0.55 } as const
export const EASE = {
  standard: [0.2, 0.8, 0.2, 1] as const,
  enter: [0.16, 1, 0.3, 1] as const,
  exit: [0.7, 0, 0.84, 0] as const,
}
export const SPRING = {
  snappy: { type: 'spring' as const, stiffness: 520, damping: 34, mass: 0.7 },
  soft: { type: 'spring' as const, stiffness: 260, damping: 26, mass: 0.8 },
  bouncy: { type: 'spring' as const, stiffness: 420, damping: 18, mass: 0.65 },
}

export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.86 },
  show: (i: number) => ({
    opacity: 1,
    scale: [0.86, 1.04, 1],
    transition: { ...SPRING.bouncy, delay: Math.min(i, 7) * 0.035 },
  }),
}

export const foldIn: Variants = {
  hidden: { opacity: 0, rotateX: -90 },
  show: {
    opacity: 1,
    rotateX: 0,
    transition: { duration: DUR.base, ease: EASE.enter },
  },
}

const instant: Transition = { duration: 0 }

/** Returns reduced-motion flag plus a helper that zeroes transitions when motion is off. */
export function useMotion() {
  // An explicit choice in the header wins; otherwise follow the device setting.
  const system = !!useReducedMotion()
  const chosen = useUI((s) => s.reduceMotion)
  const reduce = chosen ?? system
  const tr = (t: Transition): Transition => (reduce ? instant : t)
  return { reduce, tr }
}

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: DUR.base } },
  exit: { opacity: 0, transition: { duration: DUR.fast } },
}

export const slideRight: Variants = {
  hidden: { x: '100%' },
  show: { x: 0, transition: { duration: DUR.base, ease: 'easeOut' } },
  exit: { x: '100%', transition: { duration: DUR.fast } },
}

export const stepSlide: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: 24 * dir }),
  show: {
    opacity: 1,
    x: 0,
    transition: { duration: DUR.base, ease: 'easeOut' },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -24 * dir,
    transition: { duration: DUR.fast },
  }),
}

/** Punch-in used by the checklist: drops in with a hard stop. */
export const punchIn: Variants = {
  hidden: { opacity: 0, scale: 0.9, x: -8 },
  show: (i: number) => ({
    opacity: 1,
    scale: 1,
    x: 0,
    transition: { delay: i * 0.09, duration: DUR.fast, ease: 'easeOut' },
  }),
}

/** Wipe panel keyframes: left edge to right edge in 300ms. */
export const WIPE = {
  x: ['-100%', '0%', '100%'],
  times: [0, 0.5, 1],
  duration: DUR.slow,
}

/** Page enter: slides up and fades in. */
export const pageEnter: Variants = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE.enter } },
}

/** Parent that staggers its children in. */
export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
}

/** Word-by-word headline reveal. */
export const wordIn: Variants = {
  hidden: { opacity: 0, y: '0.6em', rotate: 3 },
  show: { opacity: 1, y: 0, rotate: 0, transition: SPRING.bouncy },
}

/** Reusable Phase 6-ready panel disclosure & tactile press contracts (GPU transform/opacity only). */
export const panelReveal: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: DUR.fast, ease: EASE.enter } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.12, ease: EASE.exit } },
}

export const TACTILE_CARD_CLASS =
  'transition-[transform,box-shadow,border-color] duration-150 ease-out can-hover:hover:-translate-y-0.5 focus-within:-translate-y-0.5'
