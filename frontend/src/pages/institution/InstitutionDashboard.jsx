import { ArrowRight, BookOpen, Check, Inbox, CircleDashed, GraduationCap, Mail, Network, Plus, UserPlus, Users } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import Button from '../../components/app/AppButton'
import { Card, CardTitle, ErrorState, PageHeader, PageSkeleton, Skeleton, StatCard } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { classTheme } from '../../lib/classTheme'
import { plural } from '../../lib/format'
import PendingNotice from './PendingNotice'

const todayRaw = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())
const today = todayRaw[0].toUpperCase() + todayRaw.slice(1)

/** Part des matières de chaque filière qui ont un enseignant (données réelles). */
function CoverageByProgram() {
  const programs = useApi('/institution/programs/')
  const subjects = useApi('/institution/subjects/')
  if (programs.loading || subjects.loading) return <Skeleton className="h-40" />
  if (programs.error || subjects.error) return <ErrorState error={programs.error ?? subjects.error} />
  if (!programs.data?.length) {
    return (
      <div className="rounded-lg border border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-muted">
        Aucune filière pour l’instant.{' '}
        <Link to="/etablissement/structure" className="font-medium text-sage-600 hover:underline">
          Créer la première
        </Link>
      </div>
    )
  }
  return (
    <ul className="divide-y divide-line">
      {programs.data.map((p) => {
        const list = subjects.data.filter((s) => s.program === p.id)
        const done = list.filter((s) => s.teachers.length).length
        const pct = list.length ? Math.round((done / list.length) * 100) : 0
        return (
          <li key={p.id}>
            <Link to="/etablissement/structure" className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg px-2 py-3 hover:bg-ink/[0.03] sm:grid-cols-[minmax(0,1fr)_10rem_4.5rem]">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: classTheme(p.id).base }} />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
                  <span className="block text-[12px] text-subtle">
                    {plural(list.length, 'matière')} · {plural(p.students_count, 'étudiant')}
                  </span>
                </span>
              </span>
              <span className="order-3 col-span-2 h-1.5 overflow-hidden rounded-full bg-ink/6 sm:order-none sm:col-span-1">
                <span className={`block h-full rounded-full ${pct === 100 ? 'bg-sage-600' : 'bg-sun-600'}`} style={{ width: `${pct}%` }} />
              </span>
              <span className="tabular text-right text-[12.5px] text-muted">
                {done}/{list.length}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function Setup({ counts }) {
  const steps = [
    { done: counts.programs > 0, label: 'Créer vos filières', to: '/etablissement/structure' },
    { done: counts.subjects > 0, label: 'Ajouter les matières', to: '/etablissement/structure' },
    { done: counts.teachers > 0, label: 'Inviter vos enseignants', to: '/etablissement/enseignants' },
    { done: counts.subjects > 0 && counts.unassigned_subjects === 0, label: 'Attribuer chaque matière', to: '/etablissement/structure' },
    { done: counts.students > 0, label: 'Accueillir les étudiants', to: '/etablissement/etudiants' },
  ]
  const done = steps.filter((s) => s.done).length
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[14px] font-semibold tracking-tight">Mise en place</h2>
        <span className="tabular text-[12px] text-muted">
          {done}/{steps.length}
        </span>
      </div>
      <div className="mb-3 flex gap-1" aria-hidden="true">
        {steps.map((s) => (
          <span key={s.label} className={`h-1 flex-1 rounded-full ${s.done ? 'bg-sage-600' : 'bg-ink/8'}`} />
        ))}
      </div>
      <ol className="-mx-2 space-y-px">
        {steps.map((step) => (
          <li key={step.label}>
            <Link to={step.to} className="group flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-ink/[0.04]">
              {step.done ? (
                <span className="grid size-4 place-items-center rounded-full bg-sage-600 text-white">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
              ) : (
                <CircleDashed className="size-4 text-subtle" />
              )}
              <span className={step.done ? 'text-subtle line-through decoration-line-strong' : 'text-ink'}>{step.label}</span>
              {!step.done && <ArrowRight className="ml-auto size-3.5 text-subtle opacity-0 transition group-hover:opacity-100" />}
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function Todo({ counts }) {
  const items = [
    counts.pending_students > 0 && {
      icon: Inbox,
      tone: 'text-[#8a6a0c] bg-honey/60',
      title: plural(counts.pending_students, 'demande d’inscription', 'demandes d’inscription'),
      hint: 'Ces étudiants attendent votre validation pour accéder à leurs classes.',
      to: '/etablissement/etudiants?statut=pending',
      cta: 'Examiner',
    },
    counts.unassigned_subjects > 0 && {
      icon: BookOpen,
      tone: 'text-[#8a6a0c] bg-honey/60',
      title: plural(counts.unassigned_subjects, 'matière sans enseignant', 'matières sans enseignant'),
      hint: 'Sans enseignant, une matière ne reçoit ni cours ni notes.',
      to: '/etablissement/structure',
      cta: 'Attribuer',
    },
    counts.pending_invitations > 0 && {
      icon: Mail,
      tone: 'text-sage-600 bg-sage',
      title: plural(counts.pending_invitations, 'invitation en attente', 'invitations en attente'),
      hint: 'Ces enseignants n’ont pas encore activé leur compte.',
      to: '/etablissement/enseignants',
      cta: 'Relancer',
    },
  ].filter(Boolean)

  return (
    <Card>
      <CardTitle>À traiter</CardTitle>
      {items.length === 0 ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <span className="grid size-5 place-items-center rounded-full bg-sage text-sage-600">
            <Check className="size-3" strokeWidth={3} />
          </span>
          Rien à signaler : tout est en ordre.
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map(({ icon: Icon, tone, title, hint, to, cta }) => (
            <li key={title} className="flex items-start gap-3 rounded-lg p-2.5 ring-1 ring-line">
              <span className={`grid size-7 shrink-0 place-items-center rounded-md ${tone}`}>
                <Icon className="size-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium">{title}</span>
                <span className="block text-[12px] text-subtle">{hint}</span>
              </span>
              <Link to={to} className="btn-secondary btn-sm">
                {cta}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default function InstitutionDashboard() {
  const { user, refreshUser } = useAuth()
  const { data, error, loading, reload } = useApi('/institution/overview/')

  // Si l'établissement a été validé entre-temps, on met le profil à jour.
  const liveStatus = data?.institution.status
  useEffect(() => {
    if (liveStatus && liveStatus !== user.institution?.status) refreshUser().catch(() => {})
  }, [liveStatus, user.institution?.status, refreshUser])

  if (loading) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />
  if (!data) return null
  const active = data.institution.status === 'active'
  const c = data.counts

  return (
    <div className="mx-auto max-w-[72rem] space-y-6">
      <PageHeader
        eyebrow={`${today} · année ${data.academic_year}`}
        title={`Bonjour${user.first_name ? `, ${user.first_name}` : ''}`}
        actions={
          active && (
            <>
              <Button variant="secondary" icon={UserPlus} to="/etablissement/enseignants">
                Inviter
              </Button>
              <Button icon={Plus} to="/etablissement/structure">
                Structure
              </Button>
            </>
          )
        }
      >
        Vue d’ensemble de {user.institution?.name ?? 'votre établissement'}.
      </PageHeader>

      {!active && <PendingNotice institution={data.institution} />}

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard index={0} icon={Network} label="Filières" value={c.programs} to="/etablissement/structure" hint="Semestres générés automatiquement" />
        <StatCard
          index={1}
          icon={BookOpen}
          label="Matières"
          value={c.subjects}
          to="/etablissement/structure"
          hint={c.unassigned_subjects ? `${c.unassigned_subjects} sans enseignant` : c.subjects ? 'Toutes attribuées' : 'Aucune pour l’instant'}
          tone={c.unassigned_subjects ? 'warn' : 'default'}
        />
        <StatCard index={2} icon={Users} label="Enseignants actifs" value={c.teachers} to="/etablissement/enseignants" hint={c.pending_invitations ? `${c.pending_invitations} invitation(s) en attente` : 'Équipe pédagogique'} />
        <StatCard index={3} icon={GraduationCap} label="Étudiants inscrits" value={c.students} to="/etablissement/etudiants" hint={c.pending_students ? `${c.pending_students} demande(s) à valider` : 'Inscriptions validées'} />
      </ul>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <CardTitle
            action={
              <Link to="/etablissement/structure" className="text-[12.5px] font-medium text-muted hover:text-ink">
                Tout voir
              </Link>
            }
          >
            Couverture pédagogique
          </CardTitle>
          <p className="-mt-2 mb-3 text-[12.5px] text-subtle">Matières dotées d’un enseignant cette année, par filière.</p>
          {active ? <CoverageByProgram /> : <p className="text-[13px] text-muted">Disponible après validation de l’établissement.</p>}
        </Card>
        <div className="space-y-4">
          <Todo counts={c} />
          <Setup counts={c} />
        </div>
      </div>
    </div>
  )
}
