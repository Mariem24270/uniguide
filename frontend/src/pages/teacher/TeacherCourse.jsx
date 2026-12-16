import { ArrowLeft, Eye, EyeOff, FileText, FolderInput, LoaderCircle, Pencil, Plus, Send, Trash2, Upload } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Card, EmptyState, ErrorState, PageSkeleton } from '../../components/app/ui'
import FormAlert from '../../components/forms/FormAlert'
import TextAreaField from '../../components/forms/TextAreaField'
import TextField from '../../components/forms/TextField'
import PdfViewer from '../../components/student/PdfViewer'
import Button from '../../components/app/AppButton'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatSize, plural } from '../../lib/format'
import { useConfirm } from '../../lib/confirm'
import { useToast } from '../../lib/toast'
import ActionMenu from '../../components/classroom/ActionMenu'

const MAX_SIZE = 10 * 1024 * 1024

/** Dépôt d'un PDF, rattaché ou non à un chapitre. */
function UploadButton({ courseId, chapterId, onUploaded, label = 'Ajouter un PDF' }) {
  const { toast } = useToast()
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const upload = async (file) => {
    setError('')
    if (!file) return
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setError('Seuls les PDF sont acceptés.')
    if (file.size > MAX_SIZE) return setError('Le fichier dépasse 10 Mo.')
    const body = new FormData()
    body.append('file', file)
    body.append('title', file.name.replace(/\.pdf$/i, ''))
    if (chapterId) body.append('chapter', chapterId)
    setBusy(true)
    try {
      await apiFetch(`/teacher/courses/${courseId}/documents/`, { method: 'POST', body })
      toast({ title: 'PDF ajouté', description: file.name })
      onUploaded()
    } catch (err) {
      setError(err.fieldErrors?.file ?? err.message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" tabIndex={-1} onChange={(e) => upload(e.target.files[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-dashed border-line-strong px-3 text-[12.5px] font-medium text-muted transition hover:border-sage-600/60 hover:bg-sage/40 hover:text-sage-600 disabled:opacity-60"
      >
        {busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
        {busy ? 'Envoi…' : label}
      </button>
      {error && <p className="mt-1.5 text-xs font-semibold text-danger">{error}</p>}
    </div>
  )
}

function DocumentItem({ doc, onOpen, onDeleted, chapters = [] }) {
  const confirm = useConfirm()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const remove = async () => {
    const ok = await confirm({
      title: 'Supprimer ce document ?',
      item: { title: doc.title },
      description: 'Le PDF sera effacé et les étudiants n’y auront plus accès.',
      confirmLabel: 'Supprimer le document',
      danger: true,
    })
    if (!ok) return
    setBusy(true)
    try {
      await apiFetch(`/teacher/documents/${doc.id}/`, { method: 'DELETE' })
      onDeleted()
    } catch {
      setBusy(false)
    }
  }
  // Classer le PDF dans un chapitre (ou le sortir de son chapitre).
  const moveTo = async (chapter) => {
    setBusy(true)
    try {
      await apiFetch(`/teacher/documents/${doc.id}/`, { method: 'PATCH', body: { chapter: chapter?.id ?? null } })
      toast({ title: chapter ? 'PDF classé dans le chapitre' : 'PDF retiré du chapitre', description: chapter ? `${doc.title} → ${chapter.title}` : doc.title })
      onDeleted()
    } catch (err) {
      toast({ title: 'Déplacement impossible', description: err.message, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const targets = [
    ...chapters.filter((c) => c.id !== doc.chapter).map((c) => ({ label: `${c.order_number}. ${c.title}`, icon: FolderInput, onClick: () => moveTo(c) })),
    ...(doc.chapter ? [{ label: 'Hors chapitre', icon: FileText, onClick: () => moveTo(null) }] : []),
  ]
  return (
    <li className="flex items-center gap-3 rounded-lg bg-white p-2 pl-3 shadow-xs ring-1 ring-line">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-rose text-danger">
        <FileText className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{doc.title}</p>
        <p className="text-[12px] text-subtle">PDF · {formatSize(doc.size)}</p>
      </div>
      {targets.length > 0 && (
        <ActionMenu
          label={`Classer ${doc.title} dans un chapitre`}
          trigger={
            <>
              <FolderInput className="size-3.5" /> {doc.chapter ? 'Déplacer' : 'Classer dans un chapitre'}
            </>
          }
          triggerClassName="btn-secondary btn-sm"
          items={targets}
        />
      )}
      <button type="button" onClick={() => onOpen(doc)} className="btn-primary btn-sm">
        Lire
      </button>
      <button type="button" onClick={remove} disabled={busy} aria-label={`Supprimer ${doc.title}`} className="icon-btn hover:bg-rose hover:text-danger">
        <Trash2 className="size-3.5" />
      </button>
    </li>
  )
}

function ChapterBlock({ chapter, docs, courseId, onChanged, onOpen, chapters }) {
  const confirm = useConfirm()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(chapter.title)
  const [summary, setSummary] = useState(chapter.summary)
  const [error, setError] = useState('')

  const save = async (e) => {
    e.preventDefault()
    try {
      await apiFetch(`/teacher/chapters/${chapter.id}/`, { method: 'PATCH', body: { title, summary } })
      setEditing(false)
      onChanged()
    } catch (err) {
      setError(err.message)
    }
  }
  const remove = async () => {
    const ok = await confirm({
      title: 'Supprimer ce chapitre ?',
      item: { title: chapter.title },
      description: 'Seul le chapitre disparaît : ses PDF restent dans « Autres documents ».',
      confirmLabel: 'Supprimer le chapitre',
      danger: true,
    })
    if (!ok) return
    await apiFetch(`/teacher/chapters/${chapter.id}/`, { method: 'DELETE' }).catch(() => {})
    onChanged()
  }

  return (
    <Card className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex gap-4">
        <span className="w-12 shrink-0 tabular text-3xl font-medium leading-none text-sun-600">
          {String(chapter.order_number).padStart(2, '0')}
        </span>
        {editing ? (
          <form onSubmit={save} className="flex-1 space-y-3">
            <FormAlert>{error}</FormAlert>
            <TextField label="Titre" value={title} onChange={(e) => setTitle(e.target.value)} />
            <TextAreaField label="Résumé" value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} />
            <div className="flex gap-2">
              <Button type="submit" variant="dark" size="sm">Enregistrer</Button>
              <button type="button" onClick={() => setEditing(false)} className="px-3 text-sm font-bold text-muted">Annuler</button>
            </div>
          </form>
        ) : (
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <h3 className="flex-1 font-display text-lg font-bold">{chapter.title}</h3>
              <button type="button" onClick={() => setEditing(true)} aria-label="Modifier le chapitre" className="grid size-8 place-items-center rounded-full text-subtle hover:bg-ink/5">
                <Pencil className="size-3.5" />
              </button>
              <button type="button" onClick={remove} aria-label="Supprimer le chapitre" className="grid size-8 place-items-center rounded-full text-subtle hover:bg-coral/30 hover:text-danger">
                <Trash2 className="size-3.5" />
              </button>
            </div>
            {chapter.summary && <p className="mt-1 text-sm text-muted">{chapter.summary}</p>}
          </div>
        )}
      </div>
      <div className="space-y-2">
        {docs.length > 0 && (
          <ul className="space-y-2">
            {docs.map((d) => (
              <DocumentItem key={d.id} doc={d} onOpen={onOpen} onDeleted={onChanged} chapters={chapters} />
            ))}
          </ul>
        )}
        <UploadButton courseId={courseId} chapterId={chapter.id} onUploaded={onChanged} />
      </div>
    </Card>
  )
}

function CourseEditor({ course, reload }) {
  const confirm = useConfirm()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [form, setForm] = useState({ title: course.title, description: course.description })
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [chapterTitle, setChapterTitle] = useState('')
  const [openDoc, setOpenDoc] = useState(null)
  const close = useCallback(() => setOpenDoc(null), [])

  const patch = async (body) => {
    setBusy(true)
    setError('')
    try {
      await apiFetch(`/teacher/courses/${course.id}/`, { method: 'PATCH', body })
      reload()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveInfo = async (e) => {
    e.preventDefault()
    if (await patch(form)) setSaved(true)
  }

  const togglePublish = async () => {
    if (
      !course.is_published &&
      !(await confirm({
        title: 'Publier ce cours ?',
        item: { title: course.title, meta: course.subject_name },
        details: [
          `Les étudiants verront ${plural(course.chapters.length, 'chapitre')} et ${plural(course.documents.length, 'PDF', 'PDF')}.`,
          'Ils recevront une notification.',
        ],
        confirmLabel: 'Publier le cours',
        icon: Send,
      }))
    )
      return
    patch({ is_published: !course.is_published })
  }

  const addChapter = async (e) => {
    e.preventDefault()
    if (!chapterTitle.trim()) return
    try {
      await apiFetch(`/teacher/courses/${course.id}/chapters/`, { method: 'POST', body: { title: chapterTitle } })
      setChapterTitle('')
      toast({ title: 'Chapitre ajouté', description: 'Déposez maintenant ses PDF avec « Ajouter un PDF ».' })
      reload()
    } catch (err) {
      setError(err.message)
    }
  }

  const removeCourse = async () => {
    const ok = await confirm({
      title: 'Supprimer définitivement ce cours ?',
      item: { title: course.title, meta: course.subject_name },
      description: 'Cette action est irréversible. Seront effacés :',
      details: [
        course.chapters.length > 0 && plural(course.chapters.length, 'chapitre'),
        course.documents.length > 0 && plural(course.documents.length, 'document PDF', 'documents PDF'),
        'les QCM des étudiants sur ce cours',
        'les commentaires et les conversations liés à ce cours',
      ],
      confirmLabel: 'Supprimer le cours',
      cancelLabel: 'Garder le cours',
      danger: true,
    })
    if (!ok) return
    await apiFetch(`/teacher/courses/${course.id}/`, { method: 'DELETE' })
    navigate(`/enseignant/classes/${course.subject}?onglet=travaux`, { replace: true })
  }

  const loose = course.documents.filter((d) => !d.chapter)
  const withUrl = (d) => ({ ...d, fileUrl: `/teacher/documents/${d.id}/` })

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start gap-4 rounded-xl bg-brand p-6 text-white sm:p-7">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <p className="text-[11.5px] font-medium uppercase tracking-wider text-sun">{course.subject_name}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{course.title}</h1>
          <p className="mt-2 text-sm text-cream/65">
            {course.is_published
              ? 'Publié : visible par les étudiants du semestre.'
              : 'Brouillon : invisible pour les étudiants tant qu’il n’est pas publié.'}
          </p>
        </div>
        <button
          type="button"
          onClick={togglePublish}
          disabled={busy}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold disabled:opacity-60 ${
            course.is_published ? 'bg-cream/10 text-cream ring-2 ring-cream/25' : 'bg-sun text-forest-900'
          }`}
        >
          {course.is_published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {course.is_published ? 'Repasser en brouillon' : 'Publier le cours'}
        </button>
      </header>

      <FormAlert>{error}</FormAlert>

      <Card>
        <form onSubmit={saveInfo} className="space-y-4">
          <TextField label="Titre du cours" value={form.title} onChange={(e) => (setForm({ ...form, title: e.target.value }), setSaved(false))} />
          <TextAreaField label="Description" value={form.description} onChange={(e) => (setForm({ ...form, description: e.target.value }), setSaved(false))} />
          <div className="flex items-center gap-4">
            <Button type="submit" variant="dark" size="sm" loading={busy}>Enregistrer</Button>
            {saved && <span role="status" className="text-sm font-bold text-forest-600">Enregistré</span>}
          </div>
        </form>
      </Card>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">Chapitres</h2>
        {course.chapters.length === 0 && (
          <EmptyState compact icon={FileText} title="Aucun chapitre pour l’instant">
            <p>
              <strong className="font-medium text-ink">1.</strong> Saisissez le titre d’un chapitre ci-dessous et cliquez « Ajouter ».{' '}
              <strong className="font-medium text-ink">2.</strong> Un bouton « Ajouter un PDF » apparaît dans ce chapitre.
            </p>
            {loose.length > 0 && <p className="mt-1.5">Vos PDF déjà déposés pourront ensuite y être classés (« Classer dans un chapitre »).</p>}
          </EmptyState>
        )}
        {course.chapters.map((ch) => (
          <ChapterBlock
            key={ch.id}
            chapter={ch}
            courseId={course.id}
            docs={course.documents.filter((d) => d.chapter === ch.id).map(withUrl)}
            onChanged={reload}
            onOpen={setOpenDoc}
            chapters={course.chapters}
          />
        ))}
        <form onSubmit={addChapter} className="flex flex-wrap items-center gap-2 rounded-xl bg-canvas p-2 ring-1 ring-line">
          <span className="tabular grid h-9 min-w-10 place-items-center rounded-md bg-white px-2 text-[12.5px] text-subtle ring-1 ring-line">
            {String(course.chapters.length + 1).padStart(2, '0')}
          </span>
          <label className="min-w-52 flex-1">
            <span className="sr-only">Titre du nouveau chapitre</span>
            <input
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="Titre du nouveau chapitre, ex. Introduction"
              className="h-9 w-full rounded-lg bg-white px-3 text-[13px] ring-1 ring-inset ring-line-strong outline-none placeholder:text-subtle focus:ring-2 focus:ring-sage-600"
            />
          </label>
          <button type="submit" disabled={!chapterTitle.trim()} className="btn-primary">
            <Plus className="size-4" /> Ajouter le chapitre
          </button>
        </form>
      </section>

      <Card>
        <h2 className="text-[15px] font-semibold tracking-tight">Autres documents</h2>
        <p className="mb-3 mt-0.5 text-[12.5px] text-muted">PDF rattachés au cours mais à aucun chapitre.</p>
        {loose.length > 0 && (
          <ul className="mb-3 space-y-2">
            {loose.map((d) => (
              <DocumentItem key={d.id} doc={withUrl(d)} onOpen={setOpenDoc} onDeleted={reload} chapters={course.chapters} />
            ))}
          </ul>
        )}
        <UploadButton courseId={course.id} onUploaded={reload} label="Ajouter un PDF hors chapitre" />
      </Card>

      <button type="button" onClick={removeCourse} className="inline-flex items-center gap-2 text-sm font-bold text-danger hover:underline">
        <Trash2 className="size-4" /> Supprimer ce cours
      </button>

      <PdfViewer doc={openDoc} onClose={close} />
    </div>
  )
}

export default function TeacherCourse() {
  const { id } = useParams()
  const { data: course, error, loading, reload } = useApi(`/teacher/courses/${id}/`)
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to={course ? `/enseignant/classes/${course.subject}?onglet=travaux` : '/enseignant'}
        className="inline-flex items-center gap-2 text-sm font-bold text-forest-600 hover:text-forest-900"
      >
        <ArrowLeft className="size-4" /> {course?.subject_name ?? 'Mes classes'}
      </Link>
      {loading && !course ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : course ? (
        <CourseEditor key={course.id} course={course} reload={reload} />
      ) : null}
    </div>
  )
}
