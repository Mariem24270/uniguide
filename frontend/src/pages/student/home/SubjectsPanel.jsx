import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import SubjectMark from '../../../components/app/SubjectMark'
import { TrendIcon } from '../../../components/app/ui'
import { statusStyles } from '../../../components/app/status'
import { classLink } from '../../../lib/classTheme'
import { formatNumber } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'

const order = { priority: 0, watch: 1, strong: 2, no_data: 3 }
const bar = { priority: 'bg-danger', watch: 'bg-honey-600', strong: 'bg-sage-600', no_data: 'bg-transparent' }
const word = { priority: 'text-danger', watch: 'text-[#8a6a0c]', strong: 'text-sage-600', no_data: 'text-subtle' }

/** Toutes les matières sur une même échelle de 0 à 20, de la plus fragile à la plus solide. */
export default function SubjectsPanel({ subjects, priorities }) {
  const sorted = [...subjects].sort((a, b) => order[a.status] - order[b.status] || (a.average ?? 99) - (b.average ?? 99))
  return (
    <section aria-labelledby="subjects-title" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line sm:p-7">
      <header className="flex items-center justify-between gap-4">
        <h2 id="subjects-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Tes matières
        </h2>
        <Link to="/etudiant/diagnostic" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          Voir le diagnostic <ArrowUpRight className="size-3.5" />
        </Link>
      </header>
      <ul className="-mx-3 mt-3">
        {sorted.map((s, i) => {
          const detail = priorities.find((p) => p.id === s.id)
          const weak = detail?.factors.find((f) => f.startsWith('Chapitre'))
          return (
            <li key={s.id}>
              <Link to={classLink('student', s.id)} className="group flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors hover:bg-canvas">
                <SubjectMark id={s.id} name={s.name} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-[14px] font-medium text-ink">{s.name}</span>
                      <TrendIcon trend={detail?.trend} className="size-3.5" />
                    </span>
                    <span className="tabular shrink-0 text-[15px] font-medium text-ink">{formatNumber(s.average)}</span>
                  </span>
                  <span className="relative mt-2 block h-1.5 rounded-full bg-ink/7" aria-hidden="true">
                    <motion.span
                      initial={{ width: 0 }}
                      animate={{ width: `${((s.average ?? 0) / 20) * 100}%` }}
                      transition={{ delay: 0.1 + i * 0.05, duration: 0.8, ease: easeOutExpo }}
                      className={`absolute inset-y-0 left-0 rounded-full ${bar[s.status]}`}
                    />
                    <span className="absolute -inset-y-1 left-1/2 w-px bg-ink/30" />
                  </span>
                  <span className="mt-1.5 flex gap-2 text-[12.5px] text-muted">
                    <span className={`shrink-0 font-medium ${word[s.status]}`}>{statusStyles[s.status].label}</span>
                    <span className="truncate">{weak ?? `Coefficient ${formatNumber(s.coefficient)}`}</span>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-[12.5px] text-subtle">Le trait vertical marque la moyenne, 10 sur 20.</p>
    </section>
  )
}
