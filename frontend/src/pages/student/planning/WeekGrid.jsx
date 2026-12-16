import { Check, Flag } from 'lucide-react'
import { useState } from 'react'
import { addDays, fromIso } from '../../../lib/calendar'
import { classTheme } from '../../../lib/classTheme'
import { kindStyle } from '../sessions'
import { dayLabel, sessionTitle, toMinutes, toTime } from './time'

const short = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const STEP = 15

/** Heures affichées : de la première à la dernière séance, avec un minimum de cinq heures. */
function range(sessions, week) {
  const starts = [...sessions.map((s) => toMinutes(s.start)), ...week.filter((d) => d.minutes).map((d) => toMinutes(d.start))]
  const ends = sessions.map((s) => toMinutes(s.end))
  let from = Math.floor(Math.min(...starts, 18 * 60) / 60)
  let to = Math.ceil(Math.max(...ends, from * 60 + 60) / 60)
  while (to - from < 5) {
    if (to < 24) to++
    if (to - from < 5 && from > 0) from--
  }
  return [from, to]
}

/** La semaine heure par heure. Une séance se déplace à la souris, ou depuis sa fiche au clavier. */
export default function WeekGrid({ plan, onOpen, onMove }) {
  const [now] = useState(() => new Date())
  const [drag, setDrag] = useState(null) // { session, grab }
  const [target, setTarget] = useState(null) // { day, start }
  const days = Array.from({ length: 7 }, (_, i) => addDays(plan.today, i))
  const [from, to] = range(plan.sessions, plan.preferences.week)
  const scale = to - from <= 6 ? 1.45 : 1.15 // pixels par minute
  const top = (minutes) => (minutes - from * 60) * scale
  const height = (to - from) * 60 * scale
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const nowTop = top(now.getHours() * 60 + now.getMinutes())

  const locate = (e) => {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top - drag.grab
    const raw = from * 60 + Math.round(y / scale / STEP) * STEP
    return Math.max(from * 60, Math.min(to * 60 - drag.session.minutes, raw))
  }
  const stop = () => {
    setDrag(null)
    setTarget(null)
  }

  return (
    <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]">
      <span />
      {days.map((day) => {
        const exams = plan.exams.filter((e) => e.date === day)
        const isToday = day === plan.today
        return (
          <div key={day} className="min-w-0 border-l border-line px-2 pb-3 pt-4 text-center">
            <p className={`text-[12.5px] first-letter:uppercase ${isToday ? 'font-medium text-brand' : 'text-muted'}`}>
              {isToday ? 'Aujourd’hui' : short.format(fromIso(day)).replace('.', '')}
            </p>
            <p className={`mx-auto mt-1 grid size-9 place-items-center rounded-full text-[17px] tabular-nums ${isToday ? 'bg-brand font-medium text-white' : 'text-ink'}`}>
              {fromIso(day).getDate()}
            </p>
            {exams.map((e) => (
              <p
                key={e.id}
                title={`${e.kind} : ${e.title}, ${e.subject.name}`}
                className="mt-2 flex items-center gap-1 rounded-md bg-rose px-1.5 py-1 text-left text-[11.5px] font-medium leading-tight text-danger"
              >
                <Flag aria-hidden="true" className="size-3 shrink-0 fill-danger" />
                <span className="truncate">{e.title}</span>
              </p>
            ))}
          </div>
        )
      })}

      <div className="relative border-t border-line" style={{ height }} aria-hidden="true">
        {hours.slice(1, -1).map((h) => (
          <span key={h} style={{ top: top(h * 60) }} className="absolute right-2.5 -translate-y-1/2 text-[11.5px] tabular-nums text-subtle">
            {h} h
          </span>
        ))}
      </div>
      {days.map((day) => {
        const sessions = plan.sessions.filter((s) => s.date === day)
        const ghost = target?.day === day ? target.start : null
        return (
          <div
            key={day}
            role="group"
            aria-label={dayLabel(day, plan.today)}
            style={{
              height,
              backgroundImage: 'linear-gradient(var(--color-line) 1px, transparent 1px)',
              backgroundSize: `100% ${60 * scale}px`,
            }}
            onDragOver={(e) => {
              if (!drag) return
              e.preventDefault()
              const start = locate(e)
              if (target?.day !== day || target.start !== start) setTarget({ day, start })
            }}
            onDrop={(e) => {
              if (!drag) return
              e.preventDefault()
              onMove(drag.session, { date: day, start: toTime(locate(e)) })
              stop()
            }}
            className={`relative border-l border-line transition-colors ${ghost != null ? 'bg-sage/60' : ''}`}
          >
            {day === plan.today && nowTop > 0 && nowTop < height && (
              <span aria-hidden="true" style={{ top: nowTop }} className="absolute inset-x-0 z-10 h-0.5 bg-danger before:absolute before:-left-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-danger" />
            )}
            {ghost != null && (
              <span
                aria-hidden="true"
                style={{ top: top(ghost), height: drag.session.minutes * scale }}
                className="pointer-events-none absolute inset-x-1 z-20 rounded-lg border-2 border-dashed border-brand bg-white/70 px-2 py-1 text-[12px] font-medium tabular-nums text-brand"
              >
                {toTime(ghost)}
              </span>
            )}
            {sessions.map((s) => (
              <Block
                key={s.id}
                s={s}
                style={{ top: top(toMinutes(s.start)), height: s.minutes * scale - 2 }}
                dragging={drag?.session.id === s.id}
                onOpen={() => onOpen(s)}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', String(s.id))
                  setDrag({ session: s, grab: e.clientY - e.currentTarget.getBoundingClientRect().top })
                }}
                onDragEnd={stop}
              />
            ))}
          </div>
        )
      })}
    </div>
  )
}

function Block({ s, style, dragging, onOpen, ...drag }) {
  const theme = classTheme(s.subject.id)
  const Icon = s.done ? Check : kindStyle[s.kind].icon
  const exam = s.kind === 'exam' && !s.done
  return (
    <button
      type="button"
      draggable={!s.done}
      onClick={onOpen}
      {...drag}
      title={`${sessionTitle(s)}, ${s.subject.name}`}
      aria-label={`${s.start}, ${s.kind_label} : ${sessionTitle(s)}, ${s.subject.name}${s.done ? ', faite' : ''}`}
      style={{ ...style, backgroundColor: exam ? theme.base : theme.soft, color: exam ? '#fff' : theme.base }}
      className={`absolute inset-x-1 flex flex-col overflow-hidden rounded-lg px-2 py-1.5 text-left ring-1 ring-inset ring-black/5 transition-[box-shadow,opacity] hover:z-10 hover:shadow-pop ${
        s.done ? 'opacity-50' : 'cursor-grab active:cursor-grabbing'
      } ${dragging ? 'opacity-30' : ''}`}
    >
      <span className="flex items-center gap-1 text-[11.5px] tabular-nums opacity-80">
        <Icon aria-hidden="true" className="size-3 shrink-0" strokeWidth={s.done ? 3 : 2} />
        {s.start}
      </span>
      <span className={`mt-0.5 line-clamp-2 text-[12.5px] font-medium leading-[1.25] ${s.done ? 'line-through' : ''}`}>{sessionTitle(s)}</span>
    </button>
  )
}
