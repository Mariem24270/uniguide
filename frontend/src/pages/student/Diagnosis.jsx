import { motion } from 'framer-motion'
import { AlertCircle, CalendarClock, ChevronDown, Info, Lightbulb, ScanSearch, Sparkles } from 'lucide-react'
import { useState } from 'react'
import RequireProfile from '../../components/student/RequireProfile'
import { confidenceLabels, trendLabels } from '../../components/app/status'
import {
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
  ScoreBar,
  StatusBadge,
  TrendIcon,
} from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { formatDate, formatNumber, formatRelative, plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'

function Summary({ report }) {
  const insufficient = !report.data_sufficient
  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: easeOutExpo }}
      className={`grid gap-6 rounded-xl p-6 sm:p-7 md:grid-cols-[auto_minmax(0,1fr)] md:items-center ${
        insufficient ? 'border-2 border-dashed border-sun-600 bg-white' : 'bg-brand text-white'
      }`}
    >
      <div className={`grid size-28 place-items-center rounded-full ring-[6px] ${insufficient ? 'ring-sun/60' : 'ring-sun'}`}>
        {insufficient ? (
          <AlertCircle className="size-10 text-sun-600" />
        ) : (
          <p className="text-center font-display leading-none">
            <span className="block text-4xl font-bold text-sun">{formatNumber(report.general_average)}</span>
            <span className="text-xs font-bold text-cream/55">/20</span>
          </p>
        )}
      </div>
      <div>
        <p className={`text-[11.5px] font-medium uppercase tracking-wider ${insufficient ? 'text-sun-600' : 'text-cream/55'}`}>
          {insufficient ? 'Données insuffisantes' : 'Synthèse'}
        </p>
        <p className="mt-2 font-display text-2xl font-bold leading-snug">{report.message}</p>
        <p className={`mt-2 text-sm ${insufficient ? 'text-muted' : 'text-cream/65'}`}>
          {plural(report.total_grades, 'note analysée', 'notes analysées')} · {report.subjects_evaluated}/
          {report.subjects_total} matières évaluées · mis à jour {formatRelative(report.generated_at)}
        </p>
        {insufficient && report.provisional_average != null && (
          <p className="mt-2 text-sm text-muted">
            Moyenne provisoire, à titre indicatif seulement : {formatNumber(report.provisional_average)}/20.
          </p>
        )}
      </div>
    </motion.section>
  )
}

function Chapters({ chapters }) {
  if (!chapters.length) return null
  return (
    <div>
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-subtle">Par chapitre</p>
      <ul className="space-y-2.5">
        {chapters.map((c) => (
          <li key={c.id}>
            <div className="mb-1 flex items-center gap-2 text-sm">
              <span className="truncate font-semibold">{c.title}</span>
              <span className="ml-auto shrink-0 font-display font-bold">{formatNumber(c.average)}</span>
            </div>
            <ScoreBar value={c.average} status={c.status} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function SubjectDiagnosis({ subject, rank, index }) {
  const [open, setOpen] = useState(rank != null && rank < 2)
  const id = `diag-${subject.id}`
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 + index * 0.05, duration: 0.5, ease: easeOutExpo }}
    >
      <Card className={`p-0 sm:p-0 ${subject.status === 'priority' ? 'ring-coral' : ''}`}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 text-left sm:px-6"
        >
          {rank != null && (
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-forest-900 font-display text-sm font-bold text-sun">
              {rank + 1}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-bold">{subject.name}</span>
            <span className="text-xs font-semibold text-subtle">
              coef. {formatNumber(subject.coefficient)}
              {subject.confidence && ` · ${confidenceLabels[subject.confidence]}`}
              {subject.trend && ` · ${trendLabels[subject.trend]}`}
            </span>
          </span>
          <span className="flex items-center gap-3">
            <TrendIcon trend={subject.trend} className="size-5" />
            <StatusBadge status={subject.status} />
            <span className="w-12 text-right font-display text-xl font-bold">{formatNumber(subject.average)}</span>
            <ChevronDown className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </span>
        </button>

        {open && (
          <div id={id} className="grid gap-6 border-t-2 border-line px-5 py-5 sm:px-6 md:grid-cols-2">
            <div className="space-y-5">
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-subtle">
                  <Info className="size-3.5" /> Pourquoi ce diagnostic
                </p>
                <ul className="space-y-1.5 text-sm">
                  {subject.factors.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-forest-900/40" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-mint/35 p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest-600">
                  <Lightbulb className="size-3.5" /> Conseils
                </p>
                <ul className="space-y-1.5 text-sm">
                  {subject.recommendations.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="space-y-5">
              <Chapters chapters={subject.chapters} />
              {subject.upcoming.length > 0 && (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-subtle">
                    <CalendarClock className="size-3.5" /> À venir
                  </p>
                  <ul className="space-y-1.5 text-sm">
                    {subject.upcoming.map((a) => (
                      <li key={a.id} className="flex justify-between gap-3 rounded-xl bg-coral/25 px-3 py-2">
                        <span className="font-semibold">{a.title}</span>
                        <span className="shrink-0 text-muted">{formatDate(a.date)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </motion.li>
  )
}

function Rules({ rules }) {
  return (
    <details className="group rounded-xl bg-forest-900/5 p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-display font-bold">
        <ScanSearch className="size-5 text-forest-600" /> Comment est calculé ce diagnostic ?
        <ChevronDown className="ml-auto size-5 transition-transform group-open:rotate-180" />
      </summary>
      <p className="mt-3 text-sm text-muted">
        Chaque note est ramenée sur 20, puis pondérée par le poids de l’évaluation. Le diagnostic applique des règles
        simples et transparentes ; il ne remplace pas l’avis de tes enseignants.
      </p>
      <dl className="mt-4 grid gap-2 sm:grid-cols-2">
        {rules.map((r) => (
          <div key={r.label} className="rounded-xl bg-white px-4 py-2.5 text-sm ring-1 ring-line">
            <dt className="font-bold">{r.label}</dt>
            <dd className="text-muted">{r.rule}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <Sparkles className="size-3.5" /> La prédiction par apprentissage automatique sera activée lorsque les données
        seront suffisantes.
      </p>
    </details>
  )
}

function DiagnosisContent() {
  const { data: report, error, loading, reload } = useApi('/student/diagnosis/')

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!report) return null

  const rank = Object.fromEntries(report.priorities.map((id, i) => [id, i]))
  const ordered = [...report.subjects].sort((a, b) => (rank[a.id] ?? 99) - (rank[b.id] ?? 99))

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Diagnostic pédagogique" title="Où en es-tu, et par où commencer ?">
        Analyse de tes notes par matière et par chapitre, avec les raisons de chaque conclusion.
      </PageHeader>
      <Summary report={report} />
      {report.subjects.length === 0 ? (
        <EmptyState icon={ScanSearch} title="Aucune matière à analyser">
          Les matières de ton semestre n’ont pas encore été publiées.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {ordered.map((s, i) => (
            <SubjectDiagnosis key={s.id} subject={s} rank={rank[s.id]} index={i} />
          ))}
        </ul>
      )}
      <Rules rules={report.rules} />
    </div>
  )
}

export default function Diagnosis() {
  return (
    <div className="mx-auto max-w-6xl">
      <RequireProfile eyebrow="Diagnostic pédagogique" title="Diagnostic">
        <DiagnosisContent />
      </RequireProfile>
    </div>
  )
}
