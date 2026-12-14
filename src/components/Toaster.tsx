import { AnimatePresence, motion } from 'framer-motion'
import { useUI } from '../lib/ui-store'
import { SPRING, useMotion } from '../lib/motion'
import { Button } from './ui/Button'

/** Polite live region. It stays mounted so screen readers pick up each new toast. */
export function Toaster() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismiss)
  const { reduce, tr } = useMotion()
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-3 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:right-4 sm:w-96"
    >
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={reduce ? false : { opacity: 0, x: 20, scale: 0.96 }}
            animate={{
              opacity: 1,
              x: 0,
              scale: 1,
              transition: tr(SPRING.snappy),
            }}
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, x: 16, transition: { duration: 0.12 } }
            }
            className="pointer-events-auto flex w-full items-center gap-3 rounded-xl border-2 border-edge bg-surface p-3 text-fg shadow-hard"
          >
            <p className="min-w-0 flex-1 text-sm font-bold">{t.text}</p>
            {t.action && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  t.action?.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </Button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-edge text-lg font-bold transition-transform active:translate-y-0.5"
            >
              <span aria-hidden="true">×</span>
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
