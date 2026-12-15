import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, ChevronDown, ClipboardList, FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { classTheme } from '../../lib/classTheme'
import { formatDate, formatNumber, plural } from '../../lib/format'
import { ErrorState, Skeleton } from '../app/ui'
import PdfViewer from '../student/PdfViewer'
import AssessmentDialog from '../teacher/AssessmentDialog'
import NewCourseDialog from '../teacher/NewCourseDialog'
import ActionMenu from './ActionMenu'

// Date du jour (AAAA-MM-JJ, heure locale).
const today = new Date().toLocaleDateString('sv-SE')

function Topic({ title, color, children, count }) {
  return (
    <section>
      <h2 className="flex items-baseline justify-between border-b-2 pb-2 font-display text-2xl font-bold" style={{ borderColor: color, color }}>
        {title}
        <span className="text-sm font-medium text-subtle">{count}</span>
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  )
}

function CourseRow({ course, role, color, onOpenDoc }) {
  const [open, setOpen] = useState(false)
  const loose = course.documents.filter((d) => !d.chapter)
  const href = role === 'teacher' ? `/enseignant/cours/${course.id}` : `/etudiant/cours/${course.id}`
  return (
    <li className={`rounded-xl transition-shadow ${open ? 'shadow-[0_6px_24px_-12px_rgba(6,19,13,0.35)] ring-1 ring-line' : ''}`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left hover:bg-ink/[0.04]"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: course.is_published ? color : '#8a948f' }}>
          <BookOpen className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{course.title}</span>
          <span className="block text-xs text-muted">
            {plural(course.chapters.length, 'chapitre')} · {plural(course.documents.length, 'PDF', 'PDF')}
          </span>
        </span>
        {!course.is_published && <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs font-bold text-muted">Brouillon</span>}
        <span className="hidden text-xs text-muted sm:block">
          {course.is_published ? `Publié le ${formatDate(course.publication_date)}` : ''}
        </span>
        <ChevronDown className={`size-5 shrink-0 text-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="border-t border-line px-4 py-4 sm:pl-[4.25rem]">
              {course.description && <p className="whitespace-pre-wrap text-sm text-forest-900/75">{course.description}</p>}
              {course.chapters.length > 0 && (
                <ol className="mt-3 space-y-3">
                  {course.chapters.map((ch) => (
                    <li key={ch.id}>
                      <p className="text-sm font-semibold">
                        {ch.order}. {ch.title}
                      </p>
                      <DocList docs={course.documents.filter((d) => d.chapter === ch.id)} onOpen={onOpenDoc} />
                    </li>
                  ))}
                </ol>
              )}
              {loose.length > 0 && <DocList docs={loose} onOpen={onOpenDoc} />}
              {course.documents.length === 0 && course.chapters.length === 0 && (
                <p className="text-sm text-subtle">Aucun contenu pour l’instant.</p>
              )}
              <div className="mt-4 flex justify-end">
                <Link to={href} className="btn-outline">
                  {role === 'teacher' ? 'Gérer le cours' : 'Ouvrir le cours'}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

function DocList({ docs, onOpen }) {
  if (!docs.length) return null
  return (
    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
      {docs.map((d) => (
        <li key={d.id}>
          <button
            type="button"
            onClick={() => onOpen(d)}
            className="flex w-full items-center gap-3 overflow-hidden rounded-xl bg-white text-left ring-1 ring-line-strong hover:bg-forest-900/3"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center border-r border-line bg-coral/20 text-danger">
              <FileText className="size-5" />
            </span>
            <span className="min-w-0 pr-3">
              <span className="block truncate text-sm font-semibold">{d.title}</span>
              <span className="text-xs text-subtle">PDF</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function AssessmentRow({ a, role }) {
  const past = a.date <= today
  const content = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-full ${past ? 'bg-ink/5 text-muted' : 'bg-sun text-forest-900'}`}>
        <ClipboardList className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{a.title}</span>
        <span className="block text-xs text-muted">
          {a.kind} · sur {formatNumber(a.max_score)}
          {a.chapter ? ` · ${a.chapter}` : ''}
        </span>
      </span>
      <span className="text-right text-xs">
        <span className="block text-muted">{past ? formatDate(a.date) : `Prévue le ${formatDate(a.date)}`}</span>
        {role === 'teacher' ? (
          <span className="font-semibold text-forest-700">{plural(a.graded, 'note saisie', 'notes saisies')}</span>
        ) : a.my_score != null ? (
          <span className="font-display text-base font-bold">
            {formatNumber(a.my_score)}
            <span className="text-xs font-medium text-subtle">/{formatNumber(a.max_score)}</span>
          </span>
        ) : (
          <span className="text-subtle">{past ? 'Pas encore notée' : 'À venir'}</span>
        )}
      </span>
    </>
  )
  const cls = 'flex items-center gap-4 rounded-xl px-3 py-3'
  return (
    <li>
      {role === 'teacher' ? (
        <Link to={`/enseignant/evaluations/${a.id}`} className={`${cls} hover:bg-ink/[0.04]`}>
          {content}
        </Link>
      ) : (
        <div className={cls}>{content}</div>
      )}
    </li>
  )
}

export default function ClassworkTab({ cls }) {
  const { data, error, loading, reload } = useApi(`/classes/${cls.id}/classwork/`)
  const [dialog, setDialog] = useState(null)
  const [doc, setDoc] = useState(null)
  const color = classTheme(cls.id).base
  const teacher = cls.role === 'teacher'

  if (loading) return <Skeleton className="mx-auto h-72 max-w-4xl" />
  if (error) return <ErrorState error={error} onRetry={reload} />

  const chapters = data.courses.flatMap((c) => c.chapters.map((ch) => ({ id: ch.id, title: ch.title, course: c.title })))

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {teacher && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">Les brouillons ne sont visibles que par vous.</p>
          <CreateMenu onCourse={() => setDialog('course')} onAssessment={() => setDialog('assessment')} />
        </div>
      )}

      <Topic title="Cours" color={color} count={plural(data.courses.length, 'cours', 'cours')}>
        {data.courses.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted">
            {teacher ? 'Créez votre premier cours avec le bouton « Créer ».' : 'Aucun cours publié pour le moment.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {data.courses.map((c) => (
              <CourseRow key={c.id} course={c} role={cls.role} color={color} onOpenDoc={(d) => setDoc({ ...d, fileUrl: d.file_url })} />
            ))}
          </ul>
        )}
      </Topic>

      <Topic title="Évaluations" color={color} count={plural(data.assessments.length, 'évaluation')}>
        {data.assessments.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted">
            {teacher ? 'Programmez une évaluation : elle apparaîtra dans le tableau de bord des étudiants.' : 'Aucune évaluation programmée.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {data.assessments.map((a) => (
              <AssessmentRow key={a.id} a={a} role={cls.role} />
            ))}
          </ul>
        )}
      </Topic>

      {teacher && (
        <>
          <NewCourseDialog open={dialog === 'course'} onClose={() => setDialog(null)} subjectId={cls.id} />
          {dialog === 'assessment' && (
            <AssessmentDialog open onClose={() => setDialog(null)} subject={cls} chapters={chapters} onSaved={reload} />
          )}
        </>
      )}
      <PdfViewer doc={doc} onClose={() => setDoc(null)} />
    </div>
  )
}

function CreateMenu({ onCourse, onAssessment }) {
  return (
    <ActionMenu
      label="Créer un cours ou une évaluation"
      trigger={
        <>
          <Plus className="size-4.5" /> Créer
        </>
      }
      triggerClassName="btn-primary shadow-sm"
      items={[
        { label: 'Cours', icon: BookOpen, onClick: onCourse },
        { label: 'Évaluation', icon: ClipboardList, onClick: onAssessment },
      ]}
    />
  )
}
