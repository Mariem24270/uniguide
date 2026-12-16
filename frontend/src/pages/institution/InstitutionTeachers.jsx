import { BookOpen, Check, Link2, Plus, Power, Search, UserPlus, Users } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import Avatar from '../../components/app/Avatar'
import CopyField from '../../components/app/CopyField'
import Dialog from '../../components/app/Dialog'
import DialogFooter from '../../components/app/DialogFooter'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import CreateClassDialog from '../../components/institution/CreateClassDialog'
import FormAlert from '../../components/forms/FormAlert'
import TextField from '../../components/forms/TextField'
import Button from '../../components/app/AppButton'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { isEmail } from '../../lib/validation'
import RequireActiveInstitution from './RequireActiveInstitution'
import { useConfirm } from '../../lib/confirm'
import { useToast } from '../../lib/toast'

const statuses = {
  active: { label: 'Actif', className: 'bg-sage text-sage-600 ring-sage-600/15' },
  invited: { label: 'Invitation envoyée', className: 'bg-honey/70 text-[#6f5408] ring-honey-600/20' },
  expired: { label: 'Lien expiré', className: 'bg-rose text-danger ring-danger/15' },
  disabled: { label: 'Désactivé', className: 'bg-ink/5 text-muted ring-ink/5' },
}

/** Cases à cocher des matières, regroupées par filière et semestre. */
function SubjectPicker({ subjects, value, onChange }) {
  const groups = useMemo(() => {
    const map = new Map()
    for (const s of subjects) {
      const key = `${s.program_name} · ${s.semester_name}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(s)
    }
    return [...map.entries()]
  }, [subjects])

  if (!subjects.length) {
    return <p className="text-sm text-muted">Aucune matière : créez-les d’abord dans « Filières et matières ».</p>
  }
  const toggle = (id) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  return (
    <div className="max-h-64 space-y-4 overflow-y-auto rounded-xl bg-cream/70 p-4 ring-1 ring-line">
      {groups.map(([label, items]) => (
        <fieldset key={label}>
          <legend className="mb-1.5 text-xs font-bold uppercase tracking-wider text-subtle">{label}</legend>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {items.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm hover:bg-white">
                <input
                  type="checkbox"
                  checked={value.includes(s.id)}
                  onChange={() => toggle(s.id)}
                  className="size-4 accent-forest-700"
                />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {s.teachers.length > 0 && <span className="text-xs text-subtle">{s.teachers.length} ens.</span>}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

function InviteDialog({ open, onClose, subjects, onCreated }) {
  const empty = { first_name: '', last_name: '', email: '', subjects: [] }
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [created, setCreated] = useState(null)

  const close = () => {
    onClose()
    setForm(empty)
    setErrors({})
    setFormError('')
    setCreated(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.first_name.trim()) next.first_name = 'Prénom requis.'
    if (!form.last_name.trim()) next.last_name = 'Nom requis.'
    if (!isEmail(form.email)) next.email = 'Adresse e-mail invalide.'
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    setSaving(true)
    try {
      const teacher = await apiFetch('/institution/teachers/', { method: 'POST', body: form })
      setCreated(teacher)
      onCreated()
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      size="sm:max-w-2xl"
      icon={created ? Check : UserPlus}
      title={created ? 'Compte créé' : 'Inviter un enseignant'}
      description={
        created
          ? `Transmettez ce lien à ${created.first_name} ${created.last_name}. Il est valable 7 jours et ne sera plus affiché ensuite.`
          : 'Le compte est créé sans mot de passe : l’enseignant le choisit lui-même grâce au lien d’invitation.'
      }
    >
      {created ? (
        <div className="space-y-5">
          <CopyField value={created.invite_url} label="Lien d’invitation" />
          <p className="text-sm text-muted">
            Il peut aussi se connecter directement avec Google, s’il utilise l’adresse {created.email}.
          </p>
          <DialogFooter>
            <Button onClick={close}>Terminé</Button>
          </DialogFooter>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Prénom" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} error={errors.first_name} />
            <TextField label="Nom" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} error={errors.last_name} />
          </div>
          <TextField
            label="Adresse e-mail"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            error={errors.email}
          />
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Matières enseignées (facultatif)</p>
            <SubjectPicker subjects={subjects} value={form.subjects} onChange={(v) => setForm({ ...form, subjects: v })} />
            {errors.subjects && <p className="mt-1.5 text-sm font-semibold text-danger">{errors.subjects}</p>}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={close}>
              Annuler
            </Button>
            <Button type="submit" loading={saving}>
              Créer le compte et le lien
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  )
}

function AssignDialog({ teacher, subjects, onClose, onChanged, onCreateClass }) {
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  if (!teacher) return <Dialog open={false} onClose={onClose} />
  const assigned = new Map(teacher.subjects.map((s) => [s.id, s.assignment]))

  const toggle = async (subject) => {
    setBusy(subject.id)
    setError('')
    try {
      if (assigned.has(subject.id)) {
        await apiFetch(`/institution/assignments/${assigned.get(subject.id)}/`, { method: 'DELETE' })
      } else {
        await apiFetch('/institution/assignments/', { method: 'POST', body: { teacher: teacher.id, subject: subject.id } })
      }
      await onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm:max-w-2xl"
      icon={BookOpen}
      title={`Matières de ${teacher.first_name} ${teacher.last_name}`}
      description="Pour l’année en cours. Un enseignant ne gère que les matières qui lui sont affectées."
    >
      <FormAlert>{error}</FormAlert>
      {subjects.length === 0 && (
        <p className="mb-3 rounded-xl bg-sun/40 p-4 text-sm">
          Votre établissement n’a encore aucune matière. Créez directement une classe pour cet enseignant : la filière et la matière
          seront créées en même temps.
        </p>
      )}
      <ul className="space-y-1.5">
        {subjects.map((s) => {
          const on = assigned.has(s.id)
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => toggle(s)}
                disabled={busy !== null}
                aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm ring-1 transition disabled:opacity-60 ${
                  on ? 'bg-sage ring-brand/40' : 'bg-white ring-line hover:bg-canvas hover:ring-line-strong'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{s.name}</span>
                  <span className="text-xs text-muted">
                    {s.program_name} · {s.semester_name}
                    {s.teachers.filter((t) => t.id !== teacher.id).length > 0 &&
                      ` · aussi : ${s.teachers.filter((t) => t.id !== teacher.id).map((t) => t.name).join(', ')}`}
                  </span>
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${on ? 'bg-brand text-white' : 'bg-ink/5'}`}>
                  {busy === s.id ? '…' : on ? 'Affectée' : 'Affecter'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <DialogFooter>
        <Button variant="secondary" icon={Plus} onClick={onCreateClass}>
          Créer une classe
        </Button>
        <Button onClick={onClose}>Terminé</Button>
      </DialogFooter>
    </Dialog>
  )
}

function TeachersContent() {
  const { toast } = useToast()
  const confirm = useConfirm()
  const teachers = useApi('/institution/teachers/')
  const subjects = useApi('/institution/subjects/')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [assignFor, setAssignFor] = useState(null)
  const [createFor, setCreateFor] = useState(null)
  const [link, setLink] = useState(null)
  const [query, setQuery] = useState('')
  const [actionError, setActionError] = useState(null)

  const reloadAll = useCallback(async () => {
    teachers.reload()
    subjects.reload()
  }, [teachers, subjects])

  const regenerate = async (t) => {
    setActionError(null)
    try {
      const { invite_url } = await apiFetch(`/institution/teachers/${t.id}/invitation/`, { method: 'POST' })
      setLink({ teacher: t, url: invite_url })
      teachers.reload()
    } catch (err) {
      setActionError(err)
    }
  }

  const toggleActive = async (t) => {
    const disable = t.status !== 'disabled'
    if (
      disable &&
      !(await confirm({
        title: 'Désactiver ce compte ?',
        item: { title: `${t.first_name} ${t.last_name}`, meta: t.email },
        description: 'Cette personne ne pourra plus se connecter. Vous pourrez réactiver le compte à tout moment.',
        confirmLabel: 'Désactiver',
        icon: Power,
        danger: true,
      }))
    )
      return
    setActionError(null)
    try {
      await apiFetch(`/institution/teachers/${t.id}/`, { method: 'PATCH', body: { is_active: !disable } })
      toast({ title: disable ? 'Compte désactivé' : 'Compte réactivé', description: `${t.first_name} ${t.last_name}`, tone: disable ? 'info' : 'success' })
      teachers.reload()
    } catch (err) {
      setActionError(err)
    }
  }

  if (teachers.loading || subjects.loading) return <PageSkeleton />
  if (teachers.error || subjects.error) return <ErrorState error={teachers.error ?? subjects.error} onRetry={reloadAll} />
  if (!teachers.data || !subjects.data) return null

  const q = query.trim().toLowerCase()
  const list = teachers.data.filter((t) => !q || `${t.first_name} ${t.last_name} ${t.email}`.toLowerCase().includes(q))
  // L'enseignant ouvert dans la fenêtre « Matières » est relu après chaque modification.
  const assignTeacher = assignFor && teachers.data.find((t) => t.id === assignFor)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Enseignants"
        title="L’équipe pédagogique."
        actions={
          <div className="flex flex-wrap gap-2">
            {teachers.data.length > 0 && (
              <button type="button" className="btn-outline" onClick={() => setCreateFor({ id: null })}>
                <Plus className="size-4" /> Créer une classe
              </button>
            )}
            <button type="button" className="btn-primary" onClick={() => setInviteOpen(true)}>
              <UserPlus className="size-4" /> Inviter un enseignant
            </button>
          </div>
        }
      >
        Invitez vos enseignants, puis créez leurs classes : chaque classe est une matière où l’enseignant publie cours, annonces et évaluations.
      </PageHeader>

      {actionError && <ErrorState error={actionError} />}

      {teachers.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Aucun enseignant pour l’instant"
          action={
            <Button type="button" variant="dark" size="sm" onClick={() => setInviteOpen(true)}>
              Inviter le premier
            </Button>
          }
        >
          Chaque enseignant reçoit un lien personnel pour activer son compte.
        </EmptyState>
      ) : (
        <>
          <label className="relative block w-full sm:w-80">
            <span className="sr-only">Rechercher</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un enseignant…"
              className="h-9 w-full rounded-lg bg-white pl-9 pr-3 text-[13px] ring-1 ring-inset ring-line-strong outline-none focus:ring-2 focus:ring-sage-600"
            />
          </label>
          <ul className="space-y-3">
            {list.map((t) => {
              const st = statuses[t.status]
              return (
                <li key={t.id} className="grid gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-line md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] md:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar user={{ id: t.id, first_name: t.first_name, last_name: t.last_name, email: t.email }} />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">
                        {t.first_name} {t.last_name}
                      </p>
                      <p className="truncate text-xs text-muted">{t.email}</p>
                      <span className={`mt-1 inline-flex rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset ${st.className}`}>{st.label}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.subjects.length ? (
                      t.subjects.map((s) => (
                        <span key={s.assignment} className="rounded-md bg-canvas px-2 py-0.5 text-[12px] ring-1 ring-line" title={`${s.program} · ${s.semester}`}>
                          {s.name} <span className="text-subtle">· {s.semester}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-subtle">Aucune matière affectée</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <button type="button" onClick={() => setCreateFor({ id: t.id })} className="btn-primary btn-sm">
                      <Plus className="size-3.5" /> Créer une classe
                    </button>
                    <button type="button" onClick={() => setAssignFor(t.id)} className="btn-secondary btn-sm">
                      <BookOpen className="size-3.5" /> Affecter une matière
                    </button>
                    {(t.status === 'invited' || t.status === 'expired') && (
                      <button type="button" onClick={() => regenerate(t)} className="btn-secondary btn-sm">
                        <Link2 className="size-3.5" /> Nouveau lien
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleActive(t)}
                      aria-label={t.status === 'disabled' ? 'Réactiver' : 'Désactiver'}
                      title={t.status === 'disabled' ? 'Réactiver' : 'Désactiver'}
                      className={`grid size-8 place-items-center rounded-lg ring-1 ring-inset ${t.status === 'disabled' ? 'ring-sage-600/40 text-sage-600 hover:bg-sage' : 'ring-line-strong text-muted hover:bg-rose hover:text-danger'}`}
                    >
                      <Power className="size-3.5" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      <InviteDialog open={inviteOpen} onClose={() => setInviteOpen(false)} subjects={subjects.data} onCreated={reloadAll} />
      <AssignDialog
        teacher={assignTeacher}
        subjects={subjects.data}
        onClose={() => setAssignFor(null)}
        onChanged={reloadAll}
        onCreateClass={() => {
          setCreateFor({ id: assignFor })
          setAssignFor(null)
        }}
      />
      {createFor && (
        <CreateClassDialog
          open
          key={createFor.id ?? 'all'}
          teachers={teachers.data}
          teacherId={createFor.id}
          onClose={() => setCreateFor(null)}
          onCreated={reloadAll}
        />
      )}
      <Dialog
        open={Boolean(link)}
        onClose={() => setLink(null)}
        icon={Link2}
        title="Nouveau lien d’invitation"
        description={link ? `L’ancien lien de ${link.teacher.first_name} ${link.teacher.last_name} ne fonctionne plus. Celui-ci est valable 7 jours.` : ''}
      >
        {link && <CopyField value={link.url} label="Lien d’invitation" />}
      </Dialog>
    </div>
  )
}

export default function InstitutionTeachers() {
  return (
    <div className="mx-auto max-w-6xl">
      <RequireActiveInstitution eyebrow="Enseignants" title="Enseignants">
        <TeachersContent />
      </RequireActiveInstitution>
    </div>
  )
}
