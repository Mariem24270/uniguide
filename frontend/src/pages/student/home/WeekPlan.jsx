import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Check, Flag } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import SubjectMark from '../../../components/app/SubjectMark'
import { classTheme } from '../../../lib/classTheme'
import { easeOutExpo } from '../../../lib/motion'
import { formatMinutes, kindStyle, sessionLink } from '../sessions'

const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const longDay = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

function nextDays(today) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T12:00:00`)
    d.setDate(d.getDate() + i)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { iso, date: d }
  })
}

/** Les sept prochains jours : révisions prévues et évaluations, un jour à la fois. */
export default function WeekPlan({ plan, exams, subjectId, onToggle }) {
  const [selected, setSelected] = useState(plan.today)
  const days = nextDays(plan.today)
  const sessions = plan.sessions.filter((s) => s.date === selected)
  const dayExams = exams.filter((e) => e.date === selected)
  const total = sessions.reduce((t, s) => t + s.minutes, 0)
  const label = longDay.format(new Date(`${selected}T12:00:00`))

  return (
    <section aria-labelledby="week-title" className="rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <header className="flex items-center justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-6">
        <h2 id="week-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Ta semaine
        </h2>
        <Link to="/etudiant/planning" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          Voir l’emploi du temps <ArrowUpRight className="size-3.5" />
        </Link>
      </header>

      <div className="mt-4 grid grid-cols-7 gap-1 px-3 sm:gap-2 sm:px-5" role="group" aria-label="Choisir un jour">
        {days.map(({ iso, date }) => {
          const active = iso === selected
          const items = plan.sessions.filter((s) => s.date === iso)
          const exam = exams.some((e) => e.date === iso)
          return (
            <button
              key={iso}
              type="button"
              aria-pressed={active}
              aria-label={`${longDay.format(date)} : ${items.length} séance(s)${exam ? ', évaluation' : ''}`}
              onClick={() => setSelected(iso)}
              className="group relative flex flex-col items-center rounded-xl px-1 pb-3 pt-2.5 sm:items-start sm:px-3"
            >
              {active ? (
                <motion.span
                  layoutId="week-day"
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-xl bg-sage"
                />
              ) : (
                <span className="absolute inset-0 rounded-xl transition-colors group-hover:bg-canvas" />
              )}
              <span className="relative flex w-full items-center justify-center text-[12px] text-muted sm:justify-between sm:text-[12.5px]">
                <span className="first-letter:uppercase">{weekday.format(date).replace('.', '')}</span>
                {exam && <Flag className="absolute -right-1 top-5 size-2.5 fill-danger text-danger sm:static sm:size-3.5" aria-hidden="true" />}
              </span>
              <span className={`tabular relative mt-1 text-[1.15rem] leading-none sm:text-[1.5rem] ${active ? 'font-medium text-brand' : 'text-ink'}`}>
                {date.getDate()}
              </span>
              <span className="relative mt-3 flex h-1.5 w-full max-w-24 gap-1" aria-hidden="true">
                {items.map((s) => (
                  <span
                    key={s.id}
                    style={{ backgroundColor: classTheme(s.subject.id).base, opacity: s.done ? 0.28 : 1 }}
                    className="h-full flex-1 rounded-full transition-opacity"
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-3 border-t border-line px-5 py-5 sm:px-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selected}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.28, ease: easeOutExpo }}
          >
            <p className="mb-2 flex items-baseline justify-between gap-4 text-[13.5px]">
              <span className="font-medium text-ink first-letter:uppercase">{selected === plan.today ? 'Aujourd’hui' : label}</span>
              {total > 0 && <span className="text-muted">{formatMinutes(total)} de révision</span>}
            </p>
            <ul className="-mx-2 divide-y divide-line">
              {dayExams.map((e) => (
                <li key={`e${e.id}`} className="flex items-center gap-3 px-2 py-3">
                  <span className="grid size-5 shrink-0 place-items-center">
                    <Flag className="size-4 fill-danger text-danger" />
                  </span>
                  <SubjectMark id={subjectId(e.subject)} name={e.subject} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-ink">{e.title}</span>
                    <span className="block truncate text-[13px] text-danger">
                      {e.kind} · {e.subject}
                    </span>
                  </span>
                </li>
              ))}
              {sessions.map((s) => (
                <Session key={s.id} s={s} onToggle={() => onToggle(s)} />
              ))}
            </ul>
            {sessions.length + dayExams.length === 0 && (
              <p className="py-4 text-[14px] text-muted">Rien de prévu ce jour-là. C’est un bon moment pour te reposer.</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  )
}

function Session({ s, onToggle }) {
  return (
    <li className="group flex items-center gap-3 px-2 py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={s.done}
        aria-label={`${s.subject.name}, ${s.kind_label} : séance faite`}
        onClick={onToggle}
        className={`relative grid size-5 shrink-0 place-items-center rounded-full ring-1 transition after:absolute after:-inset-2.5 active:scale-90 ${
          s.done ? 'bg-brand text-white ring-brand' : 'bg-white ring-line-strong hover:bg-sage hover:ring-brand'
        }`}
      >
        {s.done && <Check className="size-3" strokeWidth={3} />}
      </button>
      <SubjectMark id={s.subject.id} name={s.subject.name} className={`size-9 rounded-lg text-[14px] transition-opacity ${s.done ? 'opacity-40' : ''}`} />
      <span className={`min-w-0 flex-1 transition-opacity ${s.done ? 'opacity-50' : ''}`}>
        <span className={`block truncate text-[14px] font-medium text-ink ${s.done ? 'line-through' : ''}`}>
          {s.chapter?.title ?? s.subject.name}
        </span>
        <span className="block truncate text-[13px] text-muted">
          {s.kind_label} · {s.subject.name}
        </span>
      </span>
      <span className="tabular hidden text-[12.5px] text-subtle sm:block">{s.start}</span>
      <Link
        to={sessionLink(s)}
        aria-label={`${kindStyle[s.kind].cta} : ${s.chapter?.title ?? s.subject.name}`}
        className="btn-ghost -mr-2 px-2.5 text-brand sm:px-3"
      >
        <span className="hidden sm:inline">{kindStyle[s.kind].cta}</span>
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </li>
  )
}
