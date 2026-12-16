import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, ChevronDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { confidenceLabels } from '../../../components/app/status'
import SubjectMark from '../../../components/app/SubjectMark'
import { TrendIcon } from '../../../components/app/ui'
import { formatNumber, plural } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'

const tile = {
  priority: 'bg-[#f6cfc5] text-[#7c2b1c]',
  watch: 'bg-honey text-[#5f4705]',
  strong: 'bg-[#c9e2d2] text-[#1c4a35]',
  no_data: 'bg-canvas text-muted ring-1 ring-inset ring-line',
}
const legend = [
  ['priority', 'Fragile (moins de 10)'],
  ['watch', 'À consolider (10 à 12)'],
  ['strong', 'Acquis (12 et plus)'],
  ['no_data', 'Pas encore évalué'],
]
const score = (c) => (c.source === 'quiz' ? `${c.quiz.last} %` : c.source === 'grade' ? formatNumber(c.value) : '–')

/** Tous les chapitres du semestre d'un coup d'œil, matière par matière. */
export default function MasteryMap({ subjects, priorities }) {
  const order = (s) => (priorities.includes(s.id) ? priorities.indexOf(s.id) : s.average == null ? 99 : 50 + s.average / 20)
  const sorted = [...subjects].sort((a, b) => order(a) - order(b))
  const [open, setOpen] = useState(priorities[0] ?? null)

  return (
    <section aria-labelledby="map-title" className="rounded-2xl bg-white shadow-sm ring-1 ring-line">
      <header className="px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
        <h2 id="map-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Ta carte des chapitres
        </h2>
        <p className="mt-1 text-[13.5px] text-muted">Touche une matière pour comprendre son résultat.</p>
        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-muted">
          {legend.map(([status, label]) => (
            <li key={status} className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-3.5 rounded-[4px] ${tile[status]}`} />
              {label}
            </li>
          ))}
        </ul>
      </header>
      <ul className="border-t border-line">
        {sorted.map((s) => (
          <SubjectRow key={s.id} s={s} open={open === s.id} onToggle={() => setOpen(open === s.id ? null : s.id)} />
        ))}
      </ul>
    </section>
  )
}

function SubjectRow({ s, open, onToggle }) {
  const id = `matiere-${s.id}`
  return (
    <li className="border-b border-line last:border-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 px-5 py-4 text-left transition-colors hover:bg-canvas/60 sm:px-7 lg:grid-cols-[15rem_minmax(0,1fr)_auto]"
      >
        <span className="flex min-w-0 items-center gap-3">
          <SubjectMark id={s.id} name={s.name} />
          <span className="min-w-0">
            <span className="block truncate text-[14.5px] font-medium text-ink">{s.name}</span>
            <span className="block text-[12.5px] text-muted">Coefficient {formatNumber(s.coefficient)}</span>
          </span>
        </span>
        <span className="flex items-center gap-2 lg:order-last">
          <span className="w-4">
            <TrendIcon trend={s.trend} />
          </span>
          <span className="w-11 text-right text-[17px] font-medium tabular-nums text-ink">{formatNumber(s.average && Number(s.average.toFixed(1)))}</span>
          <ChevronDown className={`size-4 text-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
        </span>
        <span className="col-span-2 flex gap-1.5 lg:col-span-1">
          {s.map.length === 0 && <span className="text-[13px] text-subtle">Aucun cours publié pour l’instant</span>}
          {s.map.map((c) => (
            <span
              key={c.id}
              title={`${c.title} : ${score(c)}`}
              className={`relative flex h-12 min-w-0 flex-1 flex-col justify-center rounded-lg px-2 sm:px-3 ${tile[c.status]}`}
            >
              <span className="hidden truncate text-[12px] leading-tight sm:block">{c.title}</span>
              <span className="text-center text-[13px] font-semibold tabular-nums sm:text-left">{score(c)}</span>
              {c.recovering && <TrendingUp aria-hidden="true" className="absolute right-1.5 top-1.5 size-3.5" />}
            </span>
          ))}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: easeOutExpo }}
            className="overflow-hidden"
          >
            <Detail s={s} />
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

function Detail({ s }) {
  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-7 bg-canvas/60 px-5 py-6 sm:px-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="space-y-6 text-[14px] leading-relaxed">
        <div>
          <h3 className="font-medium text-ink">Ce que disent tes notes</h3>
          <ul className="mt-2 space-y-1.5 text-muted">
            {s.factors.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          {s.confidence && <p className="mt-2 text-[13px] text-subtle">{confidenceLabels[s.confidence]}, {plural(s.grades_count, 'note')}.</p>}
        </div>
        <div>
          <h3 className="font-medium text-ink">Ce qu’on te conseille</h3>
          <ul className="mt-2 space-y-1.5 text-muted">
            {s.recommendations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      </div>
      {s.map.length > 0 && (
        <div>
          <h3 className="text-[14px] font-medium text-ink">Chapitre par chapitre</h3>
          <ul className="mt-2 divide-y divide-line">
            {s.map.map((c) => (
              <li key={c.id} className="flex items-center gap-3.5 py-3">
                <span className={`grid h-9 w-14 shrink-0 place-items-center rounded-lg text-[13px] font-semibold tabular-nums ${tile[c.status]}`}>{score(c)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium leading-snug text-ink">{c.title}</span>
                  <span className="block text-[12.5px] text-muted">{sources(c)}</span>
                </span>
                <Link
                  to={`/etudiant/qcm?cours=${c.course.id}&chapitre=${c.id}`}
                  aria-label={`Me tester sur ${c.title}`}
                  className="btn-ghost shrink-0 px-2.5 text-brand"
                >
                  Me tester <ArrowUpRight className="size-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** D'où vient le résultat : une note officielle et un entraînement ne se confondent jamais. */
function sources(c) {
  if (!c.source) return 'Ni note ni QCM pour l’instant'
  if (c.source === 'quiz') return `D’après ${plural(c.quiz.count, 'QCM')}, aucune note officielle`
  if (!c.quiz) return 'Note officielle, aucun QCM fait'
  return `Note officielle. Dernier QCM : ${c.quiz.last} %${c.recovering ? ', ça remonte' : ''}`
}
