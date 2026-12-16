import { Check, ChevronRight, Flag } from 'lucide-react'
import { useState } from 'react'
import { addDays, fromIso } from '../../../lib/calendar'
import { classTheme } from '../../../lib/classTheme'
import { dayLabel, sessionTitle } from './time'

const letter = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })

/** Version téléphone : un jour à la fois, dans l'ordre des heures. */
export default function DayAgenda({ plan, onOpen, onToggle }) {
  const [selected, setSelected] = useState(plan.today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(plan.today, i))
  const sessions = plan.sessions.filter((s) => s.date === selected)
  const exams = plan.exams.filter((e) => e.date === selected)

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 border-b border-line p-2.5" role="group" aria-label="Choisir un jour">
        {days.map((day) => {
          const active = day === selected
          const count = plan.sessions.filter((s) => s.date === day && !s.done).length
          const exam = plan.exams.some((e) => e.date === day)
          return (
            <button
              key={day}
              type="button"
              aria-pressed={active}
              aria-label={`${dayLabel(day, plan.today)}, ${count} séance(s) à faire${exam ? ', évaluation' : ''}`}
              onClick={() => setSelected(day)}
              className={`flex flex-col items-center rounded-xl py-2 transition-colors ${active ? 'bg-brand text-white' : 'text-ink hover:bg-canvas'}`}
            >
              <span className={`text-[12px] ${active ? 'text-cream/75' : 'text-muted'}`}>{letter.format(fromIso(day)).slice(0, 3)}</span>
              <span className="mt-0.5 text-[17px] font-medium tabular-nums">{fromIso(day).getDate()}</span>
              <span className="mt-1 flex h-2 items-center">
                {exam ? (
                  <Flag aria-hidden="true" className={`size-2.5 ${active ? 'fill-sun text-sun' : 'fill-danger text-danger'}`} />
                ) : (
                  count > 0 && <span className={`size-1.5 rounded-full ${active ? 'bg-sun' : 'bg-sage-600'}`} />
                )}
              </span>
            </button>
          )
        })}
      </div>
      <div className="px-4 pb-3 pt-4">
        <p className="text-[14.5px] font-medium text-ink first-letter:uppercase">{dayLabel(selected, plan.today)}</p>
        {exams.map((e) => (
          <p key={e.id} className="mt-3 flex items-center gap-2.5 rounded-xl bg-rose px-3.5 py-3 text-[13.5px] text-danger">
            <Flag aria-hidden="true" className="size-4 shrink-0 fill-danger" />
            <span>
              <span className="font-medium">{e.title}</span>, {e.subject.name}
            </span>
          </p>
        ))}
        <ul className="mt-2 divide-y divide-line">
          {sessions.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <button
                type="button"
                role="checkbox"
                aria-checked={s.done}
                aria-label={`${sessionTitle(s)} : séance faite`}
                onClick={() => onToggle(s)}
                className={`relative grid size-6 shrink-0 place-items-center rounded-full ring-1 transition after:absolute after:-inset-2.5 active:scale-90 ${
                  s.done ? 'bg-brand text-white ring-brand' : 'ring-line-strong'
                }`}
              >
                {s.done && <Check className="size-3.5" strokeWidth={3} />}
              </button>
              <button type="button" onClick={() => onOpen(s)} className={`flex min-w-0 flex-1 items-center gap-3 text-left ${s.done ? 'opacity-50' : ''}`}>
                <span className="w-11 shrink-0 text-[14px] font-medium tabular-nums text-ink">{s.start}</span>
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: classTheme(s.subject.id).base }} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[14.5px] font-medium text-ink ${s.done ? 'line-through' : ''}`}>{sessionTitle(s)}</span>
                  <span className="block truncate text-[13px] text-muted">{s.kind_label}</span>
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-subtle" />
              </button>
            </li>
          ))}
        </ul>
        {sessions.length + exams.length === 0 && <p className="py-6 text-[14px] text-muted">Rien de prévu ce jour-là. Profites-en pour te reposer.</p>}
      </div>
    </div>
  )
}
