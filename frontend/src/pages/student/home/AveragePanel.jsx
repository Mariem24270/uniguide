import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { formatNumber, formatShortDate, plural } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'

/** Où j'en suis : moyenne du semestre et son évolution réelle, note après note. */
export default function AveragePanel({ diagnosis, progress }) {
  const ready = diagnosis.data_sufficient
  const points = progress?.timeline ?? []
  const before = progress?.month_ago_average
  const delta = ready && before != null ? diagnosis.general_average - before : null

  return (
    <section aria-label="Moyenne générale" className="flex flex-col rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[14px] font-medium text-muted">Moyenne du semestre</h2>
        <Link to="/etudiant/progression" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          Progression <ArrowUpRight className="size-3.5" />
        </Link>
      </div>
      {ready ? (
        <>
          <p className="mt-4 flex items-baseline gap-1 text-ink">
            <span className="text-[3.6rem] font-medium leading-none tracking-tight tabular-nums">{formatNumber(diagnosis.general_average)}</span>
            <span className="text-[1.1rem] text-subtle">/20</span>
          </p>
          {delta != null && (
            <p className="mt-2.5 text-[13.5px] text-muted">
              {Math.abs(delta) < 0.1 ? (
                'Stable depuis 30 jours'
              ) : (
                <>
                  <span className={`font-medium ${delta > 0 ? 'text-sage-600' : 'text-danger'}`}>
                    {delta > 0 ? '+' : '−'}
                    {formatNumber(Math.abs(delta))} pt
                  </span>{' '}
                  depuis 30 jours
                </>
              )}
            </p>
          )}
        </>
      ) : (
        <p className="mt-4 text-[15px] leading-relaxed text-ink">
          Pas encore assez de notes pour une moyenne fiable.
          <span className="mt-1 block text-[13.5px] text-muted">Elle apparaîtra dès 3 notes publiées.</span>
        </p>
      )}
      <div className="mt-auto pt-6">
        {points.length > 1 && <Trend points={points} />}
        <p className="mt-4 border-t border-line pt-4 text-[13px] text-muted">
          {plural(diagnosis.total_grades, 'note')} · {diagnosis.subjects_evaluated} matières évaluées sur {diagnosis.subjects_total}
        </p>
      </div>
    </section>
  )
}

const W = 320
const H = 84
const PAD = 6

function Trend({ points }) {
  const [hover, setHover] = useState(null)
  const values = points.map((p) => p.general)
  const min = Math.min(...values) - 0.5
  const max = Math.max(...values) + 0.5
  const x = (i) => PAD + (i / (points.length - 1)) * (W - 2 * PAD)
  const y = (v) => PAD + (1 - (v - min) / (max - min)) * (H - 2 * PAD)
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.general).toFixed(1)}`).join(' ')
  const i = hover ?? points.length - 1
  const point = points[i]

  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect()
    const ratio = ((e.clientX - box.left) / box.width) * W
    setHover(Math.max(0, Math.min(points.length - 1, Math.round(((ratio - PAD) / (W - 2 * PAD)) * (points.length - 1)))))
  }

  return (
    <div>
      <div className="relative touch-pan-y" onPointerMove={move} onPointerLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-21 w-full overflow-visible text-brand"
          role="img"
          aria-label={`Évolution de la moyenne, de ${formatNumber(values[0])} à ${formatNumber(values.at(-1))} sur 20`}
        >
          <path d={`${line} L${x(points.length - 1)},${H} L${x(0)},${H} Z`} className="fill-sage" opacity="0.7" />
          <motion.path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1, ease: easeOutExpo }}
          />
        </svg>
        <span
          aria-hidden="true"
          style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(point.general) / H) * 100}%` }}
          className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-[3px] ring-white transition-[left,top] duration-150"
        />
      </div>
      <p className="mt-2 flex justify-between gap-3 text-[12.5px] text-subtle">
        <span className="truncate">{hover == null ? 'Après ta dernière note' : point.title}</span>
        <span className="tabular shrink-0">
          {formatShortDate(point.date)} · {formatNumber(point.general)}
        </span>
      </p>
    </div>
  )
}
