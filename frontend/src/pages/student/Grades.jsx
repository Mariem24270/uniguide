import { motion } from 'framer-motion'
import { ClipboardList, History, Lock } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import RequireProfile from '../../components/student/RequireProfile'
import { Card, EmptyState, ErrorState, PageHeader, PageSkeleton, StatusBadge } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { formatDate, formatNumber, formatShortDate, plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'

const statusOf = (avg) => (avg == null ? 'no_data' : avg < 10 ? 'priority' : avg < 12 ? 'watch' : 'strong')
const tone = (v) => (v < 10 ? 'bg-coral/60' : v < 12 ? 'bg-sun/70' : 'bg-mint/70')

/** Petite courbe des notes (sur 20), avec la ligne des 10/20. */
function Sparkline({ values }) {
  if (values.length < 2) return null
  const w = 120
  const h = 36
  const x = (i) => (i / (values.length - 1)) * (w - 8) + 4
  const y = (v) => h - 4 - (v / 20) * (h - 8)
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-30" role="img" aria-label="Évolution des notes">
      <line x1="0" x2={w} y1={y(10)} y2={y(10)} className="stroke-forest-900/20" strokeDasharray="3 3" />
      <polyline points={points} fill="none" className="stroke-forest-900" strokeWidth="2" strokeLinejoin="round" />
      {values.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="3" className={v < 10 ? 'fill-coral' : 'fill-sun'} stroke="#0a1d15" strokeWidth="1.5" />
      ))}
    </svg>
  )
}

function GradeHistory({ grade }) {
  const [open, setOpen] = useState(false)
  if (!grade.history.length) return null
  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full bg-sun/50 px-2 py-0.5 text-[0.7rem] font-bold"
      >
        <History className="size-3" /> Note modifiée
      </button>
      {open && (
        <ul className="mt-1.5 space-y-0.5 text-xs text-muted">
          {grade.history.map((h, i) => (
            <li key={i}>
              {formatNumber(h.old_score)} → <strong>{formatNumber(h.new_score)}</strong> le {formatDate(h.modified_at, true)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SubjectGrades({ subject, index }) {
  const status = statusOf(subject.average)
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.55, ease: easeOutExpo }}
    >
      <Card className="p-0 sm:p-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-2 border-line px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold">{subject.name}</h2>
            <p className="text-xs font-semibold text-subtle">
              coef. {formatNumber(subject.coefficient)} · {plural(subject.grades.length, 'note')}
            </p>
          </div>
          <Sparkline values={subject.grades.map((g) => g.on_20)} />
          <div className="text-right">
            <p className="font-display text-2xl font-bold leading-none">
              {formatNumber(subject.average)}
              <span className="text-sm text-subtle">/20</span>
            </p>
            <StatusBadge status={status} className="mt-1" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <caption className="sr-only">Notes de {subject.name}</caption>
            <thead>
              <tr className="text-left text-xs font-bold uppercase tracking-wider text-subtle">
                <th scope="col" className="px-5 py-2.5 font-bold sm:px-6">Évaluation</th>
                <th scope="col" className="px-3 py-2.5 font-bold">Date</th>
                <th scope="col" className="px-3 py-2.5 font-bold">Poids</th>
                <th scope="col" className="px-5 py-2.5 text-right font-bold sm:px-6">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {subject.grades.map((g) => (
                <tr key={g.id} className="align-top">
                  <td className="px-5 py-3 sm:px-6">
                    <p className="font-bold">{g.assessment.title}</p>
                    <p className="text-xs text-muted">
                      {g.assessment.kind_label}
                      {g.assessment.chapter ? ` · ${g.assessment.chapter}` : ''}
                    </p>
                    {g.comment && <p className="mt-1 text-xs italic text-muted">« {g.comment} »</p>}
                    <GradeHistory grade={g} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{formatShortDate(g.assessment.date)}</td>
                  <td className="px-3 py-3 text-muted">×{formatNumber(g.assessment.weight)}</td>
                  <td className="px-5 py-3 text-right sm:px-6">
                    <span className={`inline-block rounded-xl px-2.5 py-1 font-display font-bold ${tone(g.on_20)}`}>
                      {formatNumber(g.score)}/{formatNumber(g.max_score)}
                    </span>
                    {g.max_score !== 20 && <p className="mt-1 text-xs text-subtle">soit {formatNumber(g.on_20)}/20</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </motion.div>
  )
}

function GradesContent() {
  const { data, error, loading, reload } = useApi('/student/grades/')

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Mes notes"
        title="Tes résultats, matière par matière."
        actions={
          <div className="rounded-xl bg-brand px-5 py-3 text-white">
            <p className="text-[0.68rem] font-bold uppercase tracking-[0.18em] text-cream/55">Moyenne générale</p>
            <p className="font-display text-3xl font-bold text-sun">
              {data.data_sufficient ? formatNumber(data.general_average) : '—'}
              <span className="text-base text-cream/50">/20</span>
            </p>
          </div>
        }
      >
        Moyennes pondérées par le poids de chaque évaluation ; la moyenne générale tient compte des coefficients.
      </PageHeader>

      <p className="flex items-center gap-2 text-xs font-semibold text-muted">
        <Lock className="size-3.5" /> Seules tes propres notes sont visibles. Toute modification par un enseignant est
        tracée.
      </p>

      {data.total === 0 ? (
        <EmptyState icon={ClipboardList} title="Aucune note pour l’instant">
          Tes notes apparaîtront ici dès que tes enseignants les publieront. Tu recevras une notification.
        </EmptyState>
      ) : (
        <>
          {!data.data_sufficient && (
            <p className="rounded-xl bg-sun/40 p-4 text-sm font-semibold">
              Avec {plural(data.total, 'note')}, la moyenne générale n’est pas encore significative.{' '}
              <Link to="/etudiant/diagnostic" className="underline">En savoir plus</Link>
            </p>
          )}
          <div className="space-y-4">
            {data.subjects.map((s, i) => (
              <SubjectGrades key={s.id} subject={s} index={i} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default function Grades() {
  return (
    <div className="mx-auto max-w-6xl">
      <RequireProfile eyebrow="Mes notes" title="Mes notes">
        <GradesContent />
      </RequireProfile>
    </div>
  )
}
