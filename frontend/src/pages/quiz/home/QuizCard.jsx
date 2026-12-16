import { motion } from 'framer-motion'
import { ArrowRight, LoaderCircle, RotateCcw, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import SubjectMark from '../../../components/app/SubjectMark'
import { formatDate, formatRelative, plural } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'
import { difficultyLabel, quizState, quizSubjectTitle, scoreStroke, scoreTone } from '../quizUtils'

const states = {
  done: { label: 'Terminé', dot: 'bg-sage-600', text: 'text-sage-600', action: 'Consulter' },
  started: { label: 'En cours', dot: 'bg-honey-600', text: 'text-[#8a6a0c]', action: 'Reprendre' },
  new: { label: 'Non commencé', dot: 'bg-line-strong', text: 'text-muted', action: 'Commencer' },
  generating: { label: 'En préparation', dot: 'bg-sage-600 animate-pulse', text: 'text-sage-600', action: 'Suivre' },
  failed: { label: 'Échec', dot: 'bg-danger', text: 'text-danger', action: 'Voir et relancer' },
}

const DAY = 86400000
const when = (date) => (Date.now() - new Date(date) < 7 * DAY ? formatRelative(date) : formatDate(date, true))

function Ring({ ratio, children, className }) {
  return (
    <span className="relative grid size-14 shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-ink/7" />
        {ratio > 0 && (
          <motion.circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className={className}
            strokeDasharray="100.5"
            initial={{ strokeDashoffset: 100.5 }}
            animate={{ strokeDashoffset: 100.5 * (1 - ratio) }}
            transition={{ duration: 0.8, ease: easeOutExpo }}
          />
        )}
      </svg>
      <span className="tabular relative text-[13px] font-medium text-ink">{children}</span>
    </span>
  )
}

/** Un QCM de la bibliothèque : où il en est, et la prochaine action à faire. */
export default function QuizCard({ quiz, base, onRetake, onRemove, busy }) {
  const state = quizState(quiz)
  const s = states[state]
  const to = `${base}/${quiz.id}`
  const ratio = quiz.total ? quiz.score / quiz.total : 0
  const primary = state === 'started' || state === 'new'

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      transition={{ duration: 0.4, ease: easeOutExpo }}
      className="group/card relative flex flex-col rounded-2xl bg-white p-5 ring-1 ring-line transition-shadow duration-200 hover:shadow-pop hover:ring-line-strong"
    >
      <div className="flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-2 text-[12.5px] font-medium ${s.text}`}>
          <span className={`size-2 rounded-full ${s.dot}`} aria-hidden="true" />
          {s.label}
          {quiz.is_retake && <span className="font-normal text-subtle">nouvel essai</span>}
        </span>
        <button
          type="button"
          onClick={() => onRemove(quiz)}
          aria-label={`Supprimer ${quiz.title}`}
          className="icon-btn relative z-10 -mr-1.5 -mt-1 text-subtle transition hover:text-danger focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/card:opacity-100"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      <div className="mt-3 flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-semibold leading-snug tracking-tight text-ink">
            <Link to={to} className="line-clamp-2 outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-sage-600">
              {quizSubjectTitle(quiz)}
            </Link>
          </h3>
          <p className="mt-2 flex items-center gap-2 text-[13px] text-muted">
            <SubjectMark id={quiz.course.subject_id} name={quiz.course.subject} className="size-4 rounded-[4px] text-[9.5px]" />
            <span className="truncate">{quiz.course.subject}</span>
          </p>
          <p className="mt-0.5 truncate text-[13px] text-subtle">{quiz.chapter ? quiz.course.title : 'Tout le cours'}</p>
        </div>
        {state === 'done' && (
          <Ring ratio={ratio} className={scoreStroke[scoreTone(ratio)]}>
            <span className="sr-only">Score : </span>
            {quiz.score}/{quiz.total}
          </Ring>
        )}
        {state === 'started' && (
          <Ring ratio={quiz.answered / quiz.total} className="text-honey-600">
            <span className="sr-only">Questions répondues : </span>
            {quiz.answered}/{quiz.total}
          </Ring>
        )}
        {state === 'generating' && (
          <Ring ratio={quiz.progress / quiz.requested} className="text-sage-600">
            <span className="sr-only">Questions prêtes : </span>
            {quiz.progress}/{quiz.requested}
          </Ring>
        )}
      </div>

      {state === 'failed' && <p title={quiz.error} className="mt-3 truncate text-[12.5px] text-muted">{quiz.error}</p>}

      <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted">
        <span>{plural(quiz.total || quiz.requested, 'question')}</span>
        <span>{difficultyLabel(quiz)}</span>
        <span>{quiz.engine === 'ai' ? 'Avec IA' : 'Sans IA'}</span>
        <time dateTime={quiz.created_at} title={formatDate(quiz.created_at, true)} className="text-subtle">
          {when(quiz.created_at)}
        </time>
      </p>

      <div className="mt-auto flex items-center gap-2 pt-5">
        <Link to={to} tabIndex={-1} className={`${primary ? 'btn-primary' : 'btn-secondary'} group/btn relative z-10 flex-1`}>
          {s.action}
          <ArrowRight className="size-3.5 transition-transform group-hover/btn:translate-x-0.5" />
        </Link>
        {state === 'done' && (
          <button type="button" onClick={() => onRetake(quiz)} disabled={busy} className="btn-ghost relative z-10">
            {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />} Recommencer
          </button>
        )}
      </div>
    </motion.li>
  )
}
