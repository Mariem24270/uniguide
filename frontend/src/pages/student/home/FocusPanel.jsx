import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import { Link } from 'react-router'
import { easeOutExpo } from '../../../lib/motion'
import { formatMinutes, inDays, kindStyle, sessionLink } from '../sessions'

/** Ce qu'il faut faire maintenant : la prochaine séance du jour, sinon la matière la plus urgente. */
function nextStep({ todaySessions, priorities }) {
  const session = todaySessions.find((s) => !s.done)
  if (session) {
    return {
      id: `s${session.id}`,
      session,
      subject: session.subject,
      title: session.chapter?.title ?? session.course?.title ?? session.subject.name,
      detail: session.chapter ? `${session.subject.name}, chapitre ${session.chapter.order}` : session.subject.name,
      text: `${kindStyle[session.kind].plan}. Prévu à ${session.start}, ${formatMinutes(session.minutes)}.`,
      cta: kindStyle[session.kind].cta,
      to: sessionLink(session),
    }
  }
  if (todaySessions.length > 0) {
    return {
      id: 'done',
      title: 'Tout est fait pour aujourd’hui',
      text: 'Tes séances du jour sont terminées. Repose-toi, ou prends un peu d’avance.',
      cta: 'Voir mon emploi du temps',
      to: '/etudiant/planning',
    }
  }
  const subject = priorities[0]
  if (subject) {
    return {
      id: `p${subject.id}`,
      subject,
      title: subject.name,
      text: subject.factors.find((f) => f.startsWith('Chapitre')) ?? subject.factors[0],
      cta: 'Voir le diagnostic',
      to: '/etudiant/diagnostic',
    }
  }
  return {
    id: 'free',
    title: 'Rien d’urgent aujourd’hui',
    text: 'Profites-en pour consolider un chapitre avec un QCM corrigé et expliqué.',
    cta: 'Faire un QCM',
    to: '/etudiant/qcm',
  }
}

export default function FocusPanel({ todaySessions, priorities, exams, onToggle }) {
  const step = nextStep({ todaySessions, priorities })
  const exam = step.subject && exams.find((e) => e.subject === step.subject.name)
  const done = todaySessions.filter((s) => s.done).length

  return (
    <section aria-label="À faire maintenant" className="relative flex min-h-[21rem] flex-col rounded-2xl bg-brand p-6 text-white shadow-pop sm:p-8">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.28, ease: easeOutExpo }}
          className="flex flex-1 flex-col gap-8 sm:flex-row sm:justify-between"
        >
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <p className="text-[13.5px] text-cream/65">{step.id === 'done' ? 'Bravo' : 'À faire maintenant'}</p>
            <h2 className="mt-3 text-balance font-display text-[2rem] font-semibold leading-[1.1] sm:text-[2.5rem]">{step.title}</h2>
            {step.detail && <p className="mt-2.5 text-[15px] text-cream/80">{step.detail}</p>}
            <p className="mt-1 max-w-md text-[14px] leading-relaxed text-cream/60">{step.text}</p>
            <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-3 pt-7">
              <Link
                to={step.to}
                className="group inline-flex h-11 items-center gap-2 rounded-xl bg-sun px-5 text-[14.5px] font-semibold text-forest-900 transition hover:bg-[#f7e594] active:translate-y-px"
              >
                {step.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              {step.session && (
                <button
                  type="button"
                  onClick={() => onToggle(step.session)}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-cream/75 transition hover:text-white"
                >
                  <Check className="size-4" /> C’est fait
                </button>
              )}
            </div>
          </div>

          {exam && (
            <div className="flex shrink-0 items-end gap-4 border-t border-cream/15 pt-5 sm:w-40 sm:flex-col sm:items-start sm:justify-start sm:gap-0 sm:border-l sm:border-t-0 sm:pl-7 sm:pt-0">
              <p className="tabular text-[4rem] font-medium leading-[0.85] text-sun sm:text-[5.5rem]">{exam.days_left}</p>
              <p className="text-[13.5px] leading-snug text-cream/75 sm:mt-4">
                {exam.days_left > 1 ? 'jours' : 'jour'} avant
                <span className="mt-0.5 block font-medium text-white">{exam.title}</span>
              </p>
              <span className="sr-only">{inDays(exam.days_left)}</span>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {todaySessions.length > 0 && (
        <div className="mt-7 flex items-center gap-4">
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {todaySessions.map((s, i) => (
              <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-cream/18">
                <motion.span
                  initial={false}
                  animate={{ scaleX: i < done ? 1 : 0 }}
                  transition={{ duration: 0.5, ease: easeOutExpo }}
                  className="block h-full origin-left rounded-full bg-sun"
                />
              </span>
            ))}
          </div>
          <p className="text-[13px] text-cream/70">
            {done} sur {todaySessions.length} aujourd’hui
          </p>
        </div>
      )}
    </section>
  )
}
