import { AlertTriangle, BadgeCheck, CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import AcademicFields from '../../components/forms/AcademicFields'
import { validateAcademic } from '../../components/forms/academic'
import FormAlert from '../../components/forms/FormAlert'
import TextField from '../../components/forms/TextField'
import { Card, CardTitle, PageHeader } from '../../components/app/ui'
import Button from '../../components/app/AppButton'
import PasswordCard from './PasswordCard'
import { levels } from '../../data/levels'

function initialForm(user) {
  const s = user.student ?? {}
  return {
    first_name: user.first_name ?? '',
    last_name: user.last_name ?? '',
    matricule: s.matricule ?? '',
    academic: {
      institution: s.institution ? String(s.institution.id) : '',
      program: s.program ? String(s.program) : '',
      semester: s.semester ? String(s.semester) : '',
      level: s.level ?? '',
    },
  }
}

export default function Profile() {
  const { user, updateProfile } = useAuth()
  const isStudent = user.role === 'student'
  const [form, setForm] = useState(() => initialForm(user))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }))
    setSaved(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const next = {}
    if (!form.first_name.trim()) next.first_name = 'Indique ton prénom.'
    if (!form.last_name.trim()) next.last_name = 'Indique ton nom.'
    if (isStudent) Object.assign(next, validateAcademic(form.academic))
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return

    setSaving(true)
    try {
      await updateProfile({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        ...(isStudent && {
          matricule: form.matricule.trim(),
          program: Number(form.academic.program),
          semester: Number(form.academic.semester),
          level: form.academic.level,
        }),
      })
      setSaved(true)
    } catch (err) {
      setErrors(err.fieldErrors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const s = user.student
  const academicChanged =
    isStudent &&
    s?.is_profile_complete &&
    (form.academic.program !== String(s.program ?? '') ||
      form.academic.semester !== String(s.semester ?? '') ||
      form.academic.level !== (s.level ?? ''))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow="Mon profil" title={isStudent ? 'Tes informations.' : 'Vos informations.'}>
        {isStudent
          ? 'Ton parcours détermine les cours, les évaluations et le diagnostic qui te concernent.'
          : user.role === 'superadmin'
            ? 'Compte super-administrateur de la plateforme UniGuide.'
            : `Compte ${user.role === 'teacher' ? 'enseignant' : 'administrateur'} rattaché à ${user.institution?.name ?? 'votre établissement'}.`}
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="space-y-4">
        {isStudent && s?.is_locked ? (
          <LockedStudentInfo user={user} />
        ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <Card>
            <CardTitle>Identité</CardTitle>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Prénom"
                value={form.first_name}
                onChange={(e) => set({ first_name: e.target.value })}
                error={errors.first_name}
                autoComplete="given-name"
                required
              />
              <TextField
                label="Nom"
                value={form.last_name}
                onChange={(e) => set({ last_name: e.target.value })}
                error={errors.last_name}
                autoComplete="family-name"
                required
              />
              <TextField
                className="sm:col-span-2"
                label="Adresse e-mail"
                value={user.email}
                readOnly
                disabled
                hint="L’adresse e-mail sert d’identifiant et ne peut pas être modifiée ici."
              />
            </div>
          </Card>

          {isStudent && (
            <Card>
              <CardTitle>Parcours académique</CardTitle>
              <div className="space-y-4">
                <AcademicFields
                  value={form.academic}
                  onChange={(academic) => set({ academic })}
                  errors={errors}
                  disabled={saving}
                />
                <TextField
                  label="Matricule (facultatif)"
                  value={form.matricule}
                  onChange={(e) => set({ matricule: e.target.value })}
                  error={errors.matricule}
                />
                {academicChanged && (
                  <p className="flex items-start gap-2 rounded-lg bg-honey/40 px-3 py-2.5 text-[13px] text-ink">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-honey-600" />
                    Changer d’établissement, de filière, de niveau ou de semestre envoie une nouvelle demande
                    d’inscription : l’accès à tes classes sera suspendu jusqu’à sa validation.
                  </p>
                )}
              </div>
            </Card>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" variant="dark" loading={saving}>
              Enregistrer
            </Button>
            {saved && (
              <p role="status" className="inline-flex items-center gap-2 text-sm font-bold text-forest-600">
                <CheckCircle2 className="size-4" /> Modifications enregistrées
              </p>
            )}
          </div>
        </form>
        )}
        <PasswordCard />
        </div>

        <aside className="space-y-4">
          <Card className="bg-brand text-white ring-0">
            <p className="text-[11.5px] font-medium uppercase tracking-wider text-cream/55">Connexion</p>
            <p className="mt-3 flex items-center gap-2 text-sm">
              <Mail className={`size-4 ${user.has_password ? 'text-sun' : 'text-cream/35'}`} />
              {user.has_password ? 'E-mail et mot de passe' : 'Sans mot de passe'}
            </p>
            <p className="mt-2 flex items-center gap-2 text-sm">
              <ShieldCheck className={`size-4 ${user.has_google ? 'text-sun' : 'text-cream/35'}`} />
              {user.has_google ? 'Compte Google associé' : 'Google non associé'}
            </p>
          </Card>
          {s?.is_profile_complete && !s.is_locked && (
            <Card>
              <p className="text-[11.5px] font-medium uppercase tracking-wider text-subtle">Actuellement</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div>
                  <dt className="text-subtle">Inscription</dt>
                  <dd className="mt-1">
                    <EnrollmentBadge status={s.enrollment_status} label={s.enrollment_status_label} />
                  </dd>
                </div>
                <div>
                  <dt className="text-subtle">Établissement</dt>
                  <dd className="font-bold">{s.institution?.name}</dd>
                </div>
                <div>
                  <dt className="text-subtle">Filière</dt>
                  <dd className="font-bold">{s.program_name}</dd>
                </div>
                <div>
                  <dt className="text-subtle">Niveau · semestre</dt>
                  <dd className="font-bold">
                    {levels.find((l) => l.value === s.level)?.label} · {s.semester_name}
                  </dd>
                </div>
              </dl>
            </Card>
          )}
        </aside>
      </div>
    </div>
  )
}

const enrollmentTones = {
  approved: 'bg-sage text-sage-600',
  pending: 'bg-honey/50 text-honey-600',
  rejected: 'bg-rose text-[#a8432f]',
}

function EnrollmentBadge({ status, label }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-medium ${enrollmentTones[status] ?? ''}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  )
}

/** Étudiant validé : identité et parcours certifiés par l'établissement, consultables mais non modifiables. */
function LockedStudentInfo({ user }) {
  const s = user.student
  const rows = [
    ['Prénom', user.first_name],
    ['Nom', user.last_name],
    ['Adresse e-mail', user.email],
    ['Établissement', s.institution?.name],
    ['Filière', s.program_name],
    ['Niveau', levels.find((l) => l.value === s.level)?.label],
    ['Semestre', s.semester_name],
    ['Matricule', s.matricule || 'Non renseigné'],
  ]
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl bg-sage px-4 py-3.5 ring-1 ring-sage-600/15">
        <BadgeCheck className="mt-0.5 size-5 shrink-0 text-sage-600" />
        <div className="text-[13.5px] leading-relaxed text-ink">
          <p className="font-medium">Inscription validée par {s.institution?.name}</p>
          <p className="text-muted">
            Ces informations sont certifiées par ton établissement et ne peuvent pas être modifiées ici. Pour une
            correction (changement de semestre, faute dans ton nom…), contacte la scolarité.
          </p>
        </div>
      </div>
      <Card>
        <CardTitle icon={Lock}>Identité et parcours</CardTitle>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[12.5px] text-subtle">{label}</dt>
              <dd className="mt-0.5 truncate text-[14px] font-medium text-ink">{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  )
}
