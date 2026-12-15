import { Link } from 'react-router'
import { Clock3, ShieldCheck, UserRoundPen, XCircle } from 'lucide-react'
import { useAuth } from '../../auth/useAuth'
import Button from '../app/AppButton'

const steps = [
  { label: 'Compte créé', done: true },
  { label: 'Parcours choisi', done: true },
  { label: 'Validation par l’établissement', done: false },
]

/**
 * Affiché tant que l'établissement n'a pas validé l'inscription : aucune donnée
 * (classes, cours, notes) n'est accessible avant cette étape.
 */
export default function EnrollmentStatus() {
  const { user } = useAuth()
  const s = user.student
  const rejected = s.enrollment_status === 'rejected'
  const institutionClosed = s.enrollment_status === 'approved' && !s.institution?.is_active

  if (institutionClosed) {
    return (
      <Panel icon={ShieldCheck} tone="muted" title="Établissement temporairement indisponible">
        {s.institution?.name} n’est pas accessible pour le moment. Tes données sont conservées ; réessaie plus tard.
      </Panel>
    )
  }

  if (rejected) {
    return (
      <Panel icon={XCircle} tone="rose" title="Inscription non validée">
        <p>
          {s.institution?.name} n’a pas validé ta demande pour {s.program_name} · {s.semester_name}.
        </p>
        {s.enrollment_note && (
          <p className="mt-3 rounded-lg bg-white px-3 py-2 text-ink ring-1 ring-line">
            <span className="font-medium">Motif :</span> {s.enrollment_note}
          </p>
        )}
        <p className="mt-3">
          Si c’est une erreur, corrige ton parcours dans ton profil : une nouvelle demande sera envoyée.
        </p>
        <div className="mt-5">
          <Button to="/etudiant/profil" icon={UserRoundPen}>Corriger mon parcours</Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel icon={Clock3} tone="honey" title="Inscription en attente de validation">
      <p>
        Ta demande pour <strong className="font-medium text-ink">{s.program_name} · {s.semester_name}</strong> a été
        transmise à <strong className="font-medium text-ink">{s.institution?.name}</strong>. Pour protéger les données
        des étudiants, tes classes, cours et notes s’ouvriront dès qu’un administrateur aura confirmé ton inscription.
      </p>
      <ol className="mt-5 grid gap-2 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-center gap-2.5 rounded-lg bg-white px-3 py-2.5 text-[13px] ring-1 ring-line">
            <span
              className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-medium ${
                step.done ? 'bg-brand text-white' : 'bg-honey text-honey-600'
              }`}
            >
              {i + 1}
            </span>
            <span className={step.done ? 'text-ink' : 'font-medium text-ink'}>{step.label}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 flex items-center gap-2 text-[13px]">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-honey-600/60" />
          <span className="relative inline-flex size-2 rounded-full bg-honey-600" />
        </span>
        Pas besoin de recharger : ton espace se déverrouille tout seul dès la validation.
      </p>
    </Panel>
  )
}

const tones = {
  honey: 'bg-honey/40 text-honey-600',
  rose: 'bg-rose text-[#a8432f]',
  muted: 'bg-canvas text-muted',
}

function Panel({ icon: Icon, tone, title, children }) {
  return (
    <section className="rounded-xl bg-white p-6 shadow-xs ring-1 ring-line sm:p-8">
      <div className="flex items-start gap-4">
        <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2>
          <div className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">{children}</div>
        </div>
      </div>
      <p className="mt-6 border-t border-line pt-4 text-[12.5px] text-subtle">
        Une question ? Contacte la scolarité de ton établissement.{' '}
        <Link to="/etudiant/notifications" className="font-medium text-brand hover:underline">Mes notifications</Link>
      </p>
    </section>
  )
}
