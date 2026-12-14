import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { Sch } from '../data'
import { useApp, type App as TrackedApp } from '../store'
import { buildPlannerQueue, type PlannerPriority } from '../lib/planner'
import { formatShortDate } from '../lib/dates'
import { downloadCalendarIcs } from '../lib/ics'
import { isPreSubmitStatus, STATUS_LABEL } from '../lib/lifecycle'
import { listRow, SPRING, useMotion } from '../lib/motion'
import { useUI } from '../lib/ui-store'
import { cn } from '../lib/utils'
import { Button } from './ui/Button'
import { Card } from './ui/Card'
import { controlClass } from './ui/Field'

const PRIORITY_STYLE: Record<PlannerPriority, string> = {
  urgent: 'bg-accent text-on-accent',
  high: 'bg-fill-ink text-on-ink',
  medium: 'bg-paper text-fg',
  low: 'bg-surface text-muted',
}

const PRIORITY_LABEL: Record<PlannerPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Normal',
}

export function PlannerPanel({
  items,
}: {
  items: { a: TrackedApp; s: Sch }[]
}) {
  const apps = useApp((st) => st.apps)
  const docReadiness = useApp((st) => st.docReadiness)
  const { setPersonalDeadline, addTask, toggleTask, removeTask } = useApp.getState()
  const toast = useUI((st) => st.toast)
  const { reduce, tr } = useMotion()

  const [selectedAppId, setSelectedAppId] = useState(
    () => items.find((i) => isPreSubmitStatus(i.a.status))?.s.id ?? items[0]?.s.id ?? '',
  )
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDate, setTaskDate] = useState('')
  const [showCompleted, setShowCompleted] = useState(false)

  const { tasks, calendarEvents } = useMemo(
    () =>
      buildPlannerQueue(
        apps,
        items.map((i) => i.s),
        docReadiness,
      ),
    [apps, items, docReadiness],
  )

  const visibleTasks = useMemo(
    () => (showCompleted ? tasks : tasks.filter((t) => !t.done)),
    [tasks, showCompleted],
  )

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    const targetId = selectedAppId || items[0]?.s.id
    if (!targetId || !taskTitle.trim()) return
    addTask(targetId, taskTitle.trim(), taskDate || null)
    setTaskTitle('')
    setTaskDate('')
    toast('Added task to application planner')
  }

  const handleExport = () => {
    if (!calendarEvents.length) {
      toast('Add a personal target date or track a scholarship with an open verified deadline first.')
      return
    }
    downloadCalendarIcs(calendarEvents)
    toast(
      `Calendar exported with ${calendarEvents.length} date${calendarEvents.length === 1 ? '' : 's'}`,
    )
  }

  const preSubmitApps = items.filter((x) => isPreSubmitStatus(x.a.status))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="section-title text-2xl font-extrabold">
            Application planner
          </h2>
          <p className="mt-1 text-sm text-muted">
            Prioritized tasks separating official closing dates from your personal target dates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowCompleted((v) => !v)}
            aria-pressed={showCompleted}
          >
            {showCompleted ? 'Hide completed' : 'Show completed'}
          </Button>
          <Button variant="primary" size="sm" onClick={handleExport}>
            Export planner (.ics)
          </Button>
        </div>
      </div>

      {preSubmitApps.length > 0 && (
        <Card as="section" aria-labelledby="personal-dates-heading">
          <h3 id="personal-dates-heading" className="text-lg font-extrabold">
            Personal target dates vs verified deadlines
          </h3>
          <p className="mt-1 text-sm text-muted">
            Set an earlier personal target so you never wait until the official deadline. Closed or unknown official dates remain clearly marked.
          </p>
          <ul className="mt-4 divide-y-2 divide-edge rounded-xl border-2 border-edge">
            {preSubmitApps.map(({ a, s }) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/s/${s.id}`}
                    className="font-bold underline-offset-2 can-hover:hover:underline"
                  >
                    {s.name}
                  </Link>
                  <p className="text-xs text-muted">
                    Stage: {STATUS_LABEL[a.status]} · Official deadline:{' '}
                    {s.deadline ? formatShortDate(s.deadline) : 'Rolling or unverified'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor={`plan-date-${s.id}`}
                    className="text-xs font-bold"
                  >
                    Personal target
                  </label>
                  <input
                    id={`plan-date-${s.id}`}
                    type="date"
                    value={a.personalDeadline ?? ''}
                    onChange={(e) =>
                      setPersonalDeadline(s.id, e.target.value || null)
                    }
                    className="min-h-[44px] rounded-xl border-2 border-edge bg-surface px-2.5 text-sm text-fg"
                  />
                  {a.personalDeadline && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setPersonalDeadline(s.id, null)}
                      aria-label={`Clear personal target date for ${s.name}`}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card as="section" aria-labelledby="task-queue-heading">
          <h3 id="task-queue-heading" className="text-lg font-extrabold">
            Prioritized action queue ({visibleTasks.length})
          </h3>
          {visibleTasks.length ? (
            <ol className="mt-4 space-y-3">
              <AnimatePresence initial={false}>
                {visibleTasks.map((task) => (
                  <motion.li
                    key={task.id}
                    layout
                    variants={listRow}
                    initial={reduce ? false : 'hidden'}
                    animate="show"
                    exit={reduce ? undefined : 'exit'}
                    transition={tr(SPRING.snappy)}
                    className={cn(
                      'flex flex-wrap items-start justify-between gap-3 rounded-xl border-2 border-edge bg-surface p-3',
                      task.done && 'opacity-65',
                    )}
                  >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'rounded-md border-2 border-edge px-2 py-0.5 text-xs font-extrabold',
                          PRIORITY_STYLE[task.priority],
                        )}
                      >
                        {PRIORITY_LABEL[task.priority]}
                      </span>
                      {task.date && (
                        <span className="rounded-md border-2 border-edge bg-paper px-2 py-0.5 text-xs font-bold text-fg">
                          {task.dateKind === 'verified'
                            ? 'Official'
                            : task.dateKind === 'renewal'
                              ? 'Renewal'
                              : 'Personal'}
                          : {formatShortDate(task.date)}
                          {task.daysAway !== null &&
                            (task.daysAway < 0
                              ? ' (past)'
                              : task.daysAway === 0
                                ? ' (today)'
                                : ` (${task.daysAway}d)`)}
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        'mt-1.5 font-bold',
                        task.done && 'line-through',
                      )}
                    >
                      {task.title}
                    </p>
                    <p className="text-sm text-muted">{task.detail}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.kind === 'custom' && task.customTaskId ? (
                      <>
                        <Button
                          size="sm"
                          variant={task.done ? 'ghost' : 'primary'}
                          onClick={() =>
                            toggleTask(task.appId, task.customTaskId!)
                          }
                        >
                          {task.done ? 'Reopen' : 'Done'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            removeTask(task.appId, task.customTaskId!)
                          }
                          aria-label={`Delete task ${task.title}`}
                        >
                          Remove
                        </Button>
                      </>
                    ) : (
                      <Link
                        to={`/s/${task.scholarship.id}`}
                        className="inline-flex min-h-[44px] items-center rounded-xl border-2 border-edge bg-surface px-3 text-sm font-bold"
                      >
                        Open
                      </Link>
                    )}
                  </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          ) : (
            <p className="mt-3 text-sm text-muted">
              No pending planner tasks. Add a personal target date or custom task to start organizing.
            </p>
          )}
        </Card>

        <Card as="section" aria-labelledby="add-task-heading" className="h-fit">
          <h3 id="add-task-heading" className="text-lg font-extrabold">
            Add custom task
          </h3>
          <form onSubmit={handleAddTask} className="mt-3 space-y-3">
            <div>
              <label htmlFor="planner-sch" className="mb-1 block text-sm font-bold">
                Application
              </label>
              <select
                id="planner-sch"
                value={selectedAppId}
                onChange={(e) => setSelectedAppId(e.target.value)}
                className={controlClass}
              >
                {items.map(({ s }) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="planner-title" className="mb-1 block text-sm font-bold">
                Task
              </label>
              <input
                id="planner-title"
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Request bonafide from college office"
                className={controlClass}
                required
              />
            </div>
            <div>
              <label htmlFor="planner-due" className="mb-1 block text-sm font-bold">
                Target date (optional)
              </label>
              <input
                id="planner-due"
                type="date"
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className={controlClass}
              />
            </div>
            <Button type="submit" className="w-full" disabled={!taskTitle.trim()}>
              Add task
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
