import { ArrowLeft, Bot, Download, Eye, FileText, LoaderCircle, Sparkles } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import PdfViewer from '../../components/student/PdfViewer'
import RequireProfile from '../../components/student/RequireProfile'
import { Card, EmptyState, ErrorState, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { downloadDocument } from '../../lib/documents'
import { formatDate, formatSize, plural } from '../../lib/format'

function DocumentRow({ doc, onOpen }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const download = async () => {
    setBusy(true)
    setError('')
    try {
      await downloadDocument(doc)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl bg-cream/70 p-3 ring-1 ring-line">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral/50">
        <FileText className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{doc.title}</p>
        <p className="text-xs text-muted">
          PDF{doc.size ? ` · ${formatSize(doc.size)}` : ''} · version {doc.version}
        </p>
        {error && <p className="text-xs font-semibold text-danger">{error}</p>}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onOpen(doc)}
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 text-xs font-medium text-white"
        >
          <Eye className="size-3.5" /> Lire
        </button>
        <button
          type="button"
          onClick={download}
          disabled={busy}
          aria-label={`Télécharger ${doc.title}`}
          className="grid size-8 place-items-center rounded-full ring-1 ring-line-strong hover:bg-ink/[0.04] disabled:opacity-50"
        >
          {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
        </button>
      </div>
    </li>
  )
}

function CourseContent() {
  const { id } = useParams()
  const { data: course, error, loading, reload } = useApi(`/student/courses/${id}/`)
  const [openDoc, setOpenDoc] = useState(null)
  const close = useCallback(() => setOpenDoc(null), [])

  if (loading) return <PageSkeleton />
  if (error) {
    return error.status === 404 ? (
      <EmptyState icon={FileText} title="Cours introuvable" action={<Link to="/etudiant/classes" className="font-bold underline">Retour à mes classes</Link>}>
        Ce cours n’existe pas ou n’est pas disponible pour ton semestre.
      </EmptyState>
    ) : (
      <ErrorState error={error} onRetry={reload} />
    )
  }
  if (!course) return null

  const loose = course.documents.filter((d) => !d.chapter)

  return (
    <div className="space-y-6">
      <header className="rounded-xl bg-brand p-6 text-white sm:p-8">
        <p className="text-[11.5px] font-medium uppercase tracking-wider text-sun">{course.subject.name}</p>
        <h1 className="mt-2 font-display text-[1.65rem] font-semibold tracking-tight">{course.title}</h1>
        {course.description && <p className="mt-3 max-w-2xl text-cream/75">{course.description}</p>}
        <p className="mt-4 text-sm text-cream/55">
          {course.teacher ? `${course.teacher} · ` : ''}publié le {formatDate(course.publication_date, true)} ·{' '}
          {plural(course.chapters.length, 'chapitre')} · {plural(course.documents.length, 'document')}
        </p>
        {course.documents.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
          <Link
            to={`/etudiant/qcm?cours=${course.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-honey px-4 py-2 text-[13.5px] font-medium text-ink transition hover:brightness-95"
          >
            <Sparkles className="size-4" /> Générer un QCM avec l’IA
          </Link>
          <Link
            to={`/etudiant/assistant?cours=${course.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-cream/10 px-4 py-2 text-[13.5px] font-medium text-cream ring-1 ring-cream/25 transition hover:bg-cream/15"
          >
            <Bot className="size-4" /> Poser une question sur ce cours
          </Link>
          </div>
        )}
      </header>

      {course.chapters.length === 0 && course.documents.length === 0 ? (
        <EmptyState icon={FileText} title="Ce cours est encore vide">
          L’enseignant n’a pas encore ajouté de chapitre ni de document.
        </EmptyState>
      ) : (
        <ol className="space-y-4">
          {course.chapters.map((chapter) => {
            const docs = course.documents.filter((d) => d.chapter === chapter.id)
            return (
              <li key={chapter.id}>
                <Card className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-start">
                  <div className="flex gap-4">
                    <span className="w-14 shrink-0 tabular text-3xl font-medium leading-none text-sun-600 text-3d-sun">
                      {String(chapter.order_number).padStart(2, '0')}
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold">{chapter.title}</h2>
                      {chapter.summary && <p className="mt-1 text-sm text-muted">{chapter.summary}</p>}
                    </div>
                  </div>
                  {docs.length ? (
                    <ul className="space-y-2">
                      {docs.map((d) => (
                        <DocumentRow key={d.id} doc={d} onOpen={setOpenDoc} />
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-subtle">Pas encore de document pour ce chapitre.</p>
                  )}
                </Card>
              </li>
            )
          })}
          {loose.length > 0 && (
            <li>
              <Card>
                <h2 className="mb-3 font-display text-lg font-bold">Autres documents</h2>
                <ul className="space-y-2">
                  {loose.map((d) => (
                    <DocumentRow key={d.id} doc={d} onOpen={setOpenDoc} />
                  ))}
                </ul>
              </Card>
            </li>
          )}
        </ol>
      )}

      <PdfViewer doc={openDoc} onClose={close} />
    </div>
  )
}

export default function CourseDetail() {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Link to="/etudiant/classes" className="inline-flex items-center gap-2 text-sm font-bold text-forest-600 hover:text-forest-900">
        <ArrowLeft className="size-4" /> Mes classes
      </Link>
      <RequireProfile eyebrow="Mes cours" title="Cours">
        <CourseContent />
      </RequireProfile>
    </div>
  )
}
