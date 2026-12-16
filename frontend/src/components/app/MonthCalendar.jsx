import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { addDays, fromIso, toIso, weekStart } from '../../lib/calendar'

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const MOVES = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

/** Choix d'une date dans un mois. `marks` : { 'AAAA-MM-JJ': texte } signale les jours déjà occupés. */
export default function MonthCalendar({ label, value, onChange, today, marks = {} }) {
  const [month, setMonth] = useState(value.slice(0, 7))
  const grid = useRef(null)
  const start = weekStart(`${month}-01`)
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i)).filter((d, i, all) => i < 35 || all[35].startsWith(month))
  const focusable = value.startsWith(month) ? value : `${month}-01`

  const shift = (n) => {
    const d = fromIso(`${month}-01`)
    d.setMonth(d.getMonth() + n)
    setMonth(toIso(d).slice(0, 7))
  }
  const onKeyDown = (e) => {
    const move = MOVES[e.key]
    if (!move) return
    e.preventDefault()
    const next = addDays(e.target.dataset.day ?? value, move)
    onChange(next)
    setMonth(next.slice(0, 7))
    requestAnimationFrame(() => grid.current?.querySelector(`[data-day="${next}"]`)?.focus())
  }

  return (
    <div role="group" aria-label={label}>
      <div className="flex items-center justify-between">
        <p className="text-[14px] font-medium text-ink first-letter:uppercase" aria-live="polite">
          {monthFmt.format(fromIso(`${month}-01`))}
        </p>
        <div className="-mr-1.5 flex">
          <button type="button" onClick={() => shift(-1)} aria-label="Mois précédent" className="icon-btn size-8">
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" onClick={() => shift(1)} aria-label="Mois suivant" className="icon-btn size-8">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div aria-hidden="true" className="mt-2 grid grid-cols-7 text-center text-[11.5px] text-subtle">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div ref={grid} onKeyDown={onKeyDown} className="mt-1 grid grid-cols-7">
        {days.map((day) => {
          const selected = day === value
          const inMonth = day.startsWith(month)
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              tabIndex={day === focusable ? 0 : -1}
              aria-pressed={selected}
              aria-current={day === today ? 'date' : undefined}
              aria-label={`${dayFmt.format(fromIso(day))}${marks[day] ? `, déjà prévu : ${marks[day]}` : ''}`}
              title={marks[day]}
              onClick={() => {
                onChange(day)
                setMonth(day.slice(0, 7))
              }}
              className={`relative tabular-nums mx-auto grid size-9 place-items-center rounded-full text-[13px] transition-colors ${
                selected
                  ? 'bg-brand font-semibold text-white'
                  : `hover:bg-sage ${day === today ? 'font-semibold text-brand ring-1 ring-inset ring-brand/40' : inMonth ? 'text-ink' : 'text-subtle/60'}`
              }`}
            >
              {Number(day.slice(8))}
              {marks[day] && <span aria-hidden="true" className={`absolute bottom-1 size-1 rounded-full ${selected ? 'bg-sun' : 'bg-coral'}`} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
