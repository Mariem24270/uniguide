import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, BookOpen, CalendarCheck, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { formatNumber } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'
import { inDays } from '../sessions'

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const key = (a) => `${a.subject.id}-${a.chapter?.id ?? 0}`
const name = (a) => a.chapter?.title ?? a.subject.name
const result = (a) => (a.source === 'quiz' ? { value: Math.round(a.value * 5), unit: '%' } : { value: formatNumber(a.value), unit: '/20' })

/** Par quoi commencer : jusqu'à trois chapitres, classés par ce qu'ils peuvent faire gagner. */
export default function ActionPanel({ report }) {
  const [selected, setSelected] = useState(0)
  const { actions } = report

  if (!report.data_sufficient) return <Waiting report={report} />
  if (!actions.length) return <AllGood average={report.general_average} />

  const a = actions[selected]
  const r = result(a)
  const qcm = a.course && `/etudiant/qcm?cours=${a.course.id}${a.chapter ? `&chapitre=${a.chapter.id}` : ''}`

  return (
    <section aria-label="Par où commencer" className="grid grid-cols-1 overflow-hidden rounded-2xl bg-brand text-white shadow-pop lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-h-[21rem] p-6 sm:p-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={key(a)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.35, ease: easeOutExpo }}
            className="flex h-full flex-col"
          >
            <div className="flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-[13.5px] text-cream/65">{selected === 0 ? 'Commence par' : 'À travailler ensuite'}</p>
                <h2 className="mt-2 text-balance font-display text-[2rem] font-semibold leading-[1.1] sm:text-[2.5rem]">{name(a)}</h2>
                {a.chapter && (
                  <p className="mt-2 text-[15px] text-cream/80">
                    {a.subject.name}, chapitre {a.chapter.order}
                  </p>
                )}
              </div>
              <p className="shrink-0 text-sun">
                <span className="text-[3.4rem] font-medium leading-none tracking-tight tabular-nums">{r.value}</span>
                <span className="text-[1.1rem] text-cream/60">{r.unit}</span>
              </p>
            </div>
            <p className="mt-5 max-w-lg text-[14.5px] leading-relaxed text-cream/75">
              Pourquoi : {a.reasons.join(', ')}
              {a.exam && (
                <>
                  , et <span className="font-medium text-white">{a.exam.title}</span> {inDays(a.exam.days_left)}
                </>
              )}
              .
            </p>
            <div className="mt-auto pt-7">
              {a.course ? (
                <div className="flex flex-wrap gap-2.5">
                  <Link
                    to={`/etudiant/cours/${a.course.id}`}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-sun px-5 text-[14.5px] font-semibold text-forest-900 transition hover:bg-[#f7e594] active:translate-y-px"
                  >
                    <BookOpen className="size-4" /> Revoir le cours
                  </Link>
                  <Link
                    to={qcm}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-white/10 px-5 text-[14.5px] font-medium transition hover:bg-white/16 active:translate-y-px"
                  >
                    <ListChecks className="size-4" /> Me tester
                  </Link>
                </div>
              ) : (
                <p className="text-[13.5px] text-cream/70">Aucun cours n’est encore publié dans cette matière.</p>
              )}
              <Link to="/etudiant/planning" className="mt-4 inline-flex items-center gap-2 text-[13.5px] text-cream/75 transition hover:text-white">
                <CalendarCheck className="size-4 shrink-0" />
                {a.session
                  ? `Déjà dans ton emploi du temps : ${dayFmt.format(new Date(`${a.session.date}T12:00:00`))} à ${a.session.start}`
                  : 'Voir mon emploi du temps'}
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="bg-forest-900/30 p-3 sm:p-4">
        <p className="px-3 pb-1 pt-2 text-[13px] text-cream/65">
          {actions.length > 1 ? 'Les chapitres qui comptent le plus' : 'Un seul point faible repéré'}
        </p>
        <ol>
          {actions.map((x, i) => {
            const active = i === selected
            const v = result(x)
            return (
              <li key={key(x)}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelected(i)}
                  className={`group flex w-full items-center gap-3.5 rounded-xl px-3 py-3.5 text-left transition-colors ${active ? 'bg-white/10' : 'hover:bg-white/6'}`}
                >
                  <span className={`w-4 text-[15px] font-medium tabular-nums ${active ? 'text-sun' : 'text-cream/50'}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-medium">{name(x)}</span>
                    <span className="block truncate text-[12.5px] text-cream/60">{x.chapter ? x.subject.name : 'Toute la matière'}</span>
                  </span>
                  <span className="text-[13.5px] tabular-nums text-cream/80">
                    {v.value}
                    {v.unit}
                  </span>
                  <ArrowRight className={`size-4 transition ${active ? 'text-sun' : 'text-cream/30 group-hover:text-cream/70'}`} />
                </button>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

/** Pas assez de notes : on le dit, et on propose ce qui reste utile. */
function Waiting({ report }) {
  const needed = 3
  return (
    <section className="flex flex-col gap-7 rounded-2xl bg-honey/45 p-6 ring-1 ring-honey-600/20 sm:p-8 md:flex-row md:items-center md:justify-between">
      <div className="max-w-xl">
        <h2 className="text-balance text-[1.6rem] font-semibold leading-tight tracking-tight text-ink">Encore trop tôt pour conclure</h2>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink/75">{report.message}</p>
        <Link to="/etudiant/qcm" className="btn-primary mt-5">
          <ListChecks className="size-4" /> Me tester avec un QCM
        </Link>
      </div>
      <div className="w-full max-w-52 shrink-0">
        <p className="text-[2.6rem] font-medium leading-none tabular-nums text-ink">
          {report.total_grades}
          <span className="text-[1.1rem] text-ink/55"> / {needed} notes</span>
        </p>
        <div aria-hidden="true" className="mt-4 flex gap-1.5">
          {Array.from({ length: needed }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < report.total_grades ? 'bg-brand' : 'bg-ink/12'}`} />
          ))}
        </div>
      </div>
    </section>
  )
}

function AllGood({ average }) {
  return (
    <section className="rounded-2xl bg-brand p-6 text-white shadow-pop sm:p-8">
      <h2 className="max-w-xl text-balance font-display text-[2rem] font-semibold leading-[1.1]">Aucun chapitre fragile, continue comme ça</h2>
      <p className="mt-3 max-w-lg text-[14.5px] leading-relaxed text-cream/75">
        Ta moyenne est de {formatNumber(average)}/20. Un QCM de temps en temps suffit pour garder ce niveau.
      </p>
      <Link to="/etudiant/qcm" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-sun px-5 text-[14.5px] font-semibold text-forest-900 hover:bg-[#f7e594]">
        <ListChecks className="size-4" /> Faire un QCM
      </Link>
    </section>
  )
}
