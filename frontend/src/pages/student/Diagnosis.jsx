import { motion } from 'framer-motion'
import { Info, ScanSearch } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/app/AppButton'
import Dialog from '../../components/app/Dialog'
import { EmptyState, ErrorState, Skeleton } from '../../components/app/ui'
import RequireProfile from '../../components/student/RequireProfile'
import { useApi } from '../../hooks/useApi'
import { formatNumber, formatRelative, plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'
import ActionPanel from './diagnosis/ActionPanel'
import MasteryMap from './diagnosis/MasteryMap'
import Simulator from './diagnosis/Simulator'

const rise = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.55, ease: easeOutExpo },
})

/** Diagnostic : quoi travailler d'abord, pourquoi, et ce que cela peut changer. */
function DiagnosisContent() {
  const { data: report, error, loading, reload } = useApi('/student/diagnosis/')
  const [method, setMethod] = useState(false)

  return (
    <div className="space-y-8 pb-10">
      <motion.header {...rise(0)} className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-2">
        <div className="max-w-2xl">
          <h1 className="font-display text-[2rem] font-semibold leading-[1.08] text-ink sm:text-[2.6rem]">Ton diagnostic</h1>
          {report && (
            <p className="mt-3 text-[15px] leading-relaxed text-muted">
              {report.data_sufficient && (
                <>
                  <span className="font-medium text-ink">{formatNumber(report.general_average)}/20 de moyenne.</span>{' '}
                </>
              )}
              {plural(report.total_grades, 'note')}, {report.subjects_evaluated} matières évaluées sur {report.subjects_total}. Analysé{' '}
              {formatRelative(report.generated_at)}.
            </p>
          )}
        </div>
        {report && (
          <Button variant="secondary" icon={Info} onClick={() => setMethod(true)}>
            Comment c’est calculé
          </Button>
        )}
      </motion.header>

      {loading ? (
        <div className="space-y-5" aria-busy="true" aria-label="Chargement">
          <Skeleton className="h-84 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !report ? null : report.subjects.length === 0 ? (
        <EmptyState icon={ScanSearch} title="Aucune matière à analyser">
          Les matières de ton semestre n’ont pas encore été publiées.
        </EmptyState>
      ) : (
        <>
          <motion.div {...rise(1)}>
            <ActionPanel report={report} />
          </motion.div>
          <motion.div {...rise(2)}>
            <MasteryMap subjects={report.subjects} priorities={report.priorities} />
          </motion.div>
          {report.data_sufficient && report.to_come.length > 0 && (
            <motion.div {...rise(3)}>
              <Simulator report={report} />
            </motion.div>
          )}
        </>
      )}
      {report && <Method open={method} onClose={() => setMethod(false)} rules={report.rules} />}
    </div>
  )
}

function Method({ open, onClose, rules }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={ScanSearch}
      title="Comment c’est calculé"
      description="Des règles simples, les mêmes pour tous. Elles ne remplacent pas l’avis de tes enseignants."
      size="sm:max-w-xl"
    >
      <div className="space-y-5 text-[14px] leading-relaxed text-muted">
        <p>
          Chaque note est ramenée sur 20, puis pondérée par l’importance de l’évaluation. L’ordre des chapitres à travailler dépend de trois choses :
          l’écart avec 12/20, le coefficient de la matière et la proximité d’une évaluation.
        </p>
        <p>Sans note officielle, un chapitre est estimé avec ton dernier QCM. Un QCM ne change jamais ta moyenne.</p>
        <dl className="divide-y divide-line border-t border-line">
          {rules.map((r) => (
            <div key={r.label} className="grid gap-x-5 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <dt className="font-medium text-ink">{r.label}</dt>
              <dd className="first-letter:uppercase">{r.rule}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Dialog>
  )
}

export default function Diagnosis() {
  return (
    <div className="mx-auto max-w-6xl">
      <RequireProfile title="Diagnostic">
        <DiagnosisContent />
      </RequireProfile>
    </div>
  )
}
