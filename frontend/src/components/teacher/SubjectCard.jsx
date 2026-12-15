import { motion } from 'framer-motion'
import { AlertTriangle, ArrowUpRight, BookOpen, Users } from 'lucide-react'
import { Link } from 'react-router'
import { classTheme } from '../../lib/classTheme'
import { formatNumber, plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'
import { ScoreBar } from '../app/ui'

const statusOf = (avg) => (avg == null ? 'no_data' : avg < 10 ? 'priority' : avg < 12 ? 'watch' : 'strong')

export default function SubjectCard({ subject, index = 0 }) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.5, ease: easeOutExpo }}
    >
      <Link
        to={`/enseignant/classes/${subject.id}?onglet=notes`}
        style={{ borderTopColor: classTheme(subject.id).base }}
        className="group flex h-full flex-col rounded-xl border-t-[6px] bg-white p-5 ring-1 ring-line transition-shadow "
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-forest-600">
              {subject.program} · {subject.semester}
            </p>
            <p className="mt-0.5 font-display text-lg font-bold leading-snug">{subject.name}</p>
          </div>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink/5 transition group-hover:bg-mint/60">
            <ArrowUpRight className="size-4.5" />
          </span>
        </div>
        {'class_average' in subject && (
          <div className="mt-4">
            <div className="mb-1.5 flex items-baseline justify-between text-sm">
              <span className="font-semibold text-muted">Moyenne de la classe</span>
              <span className="font-display text-lg font-bold">{formatNumber(subject.class_average)}</span>
            </div>
            <ScoreBar value={subject.class_average} status={statusOf(subject.class_average)} />
          </div>
        )}
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5" /> {plural(subject.students, 'étudiant')}
          </span>
          {'courses' in subject && (
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5" /> {plural(subject.courses, 'cours publié', 'cours publiés')}
              {subject.drafts > 0 && ` · ${plural(subject.drafts, 'brouillon')}`}
            </span>
          )}
          {subject.at_risk > 0 && (
            <span className="inline-flex items-center gap-1.5 text-danger">
              <AlertTriangle className="size-3.5" /> {subject.at_risk} en difficulté
            </span>
          )}
        </div>
      </Link>
    </motion.li>
  )
}
