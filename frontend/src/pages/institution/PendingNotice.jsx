import { Ban, Clock } from 'lucide-react'

/** Affiché tant que l'établissement n'est pas actif : en attente de validation, ou suspendu par UniGuide. */
export default function PendingNotice({ institution }) {
  const name = institution?.name ?? 'votre établissement'
  const suspended = institution?.status === 'suspended'
  const Icon = suspended ? Ban : Clock
  return (
    <section
      className={`flex flex-wrap items-start gap-4 rounded-xl p-5 ring-1 ${
        suspended ? 'bg-rose/70 ring-danger/20' : 'bg-honey/40 ring-honey-600/25'
      }`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg bg-white ring-1 ${
          suspended ? 'text-danger ring-danger/20' : 'text-[#8a6a0c] ring-honey-600/25'
        }`}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-semibold">
          {suspended ? 'Établissement suspendu' : 'Établissement en attente de validation'}
        </h2>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          {suspended
            ? `L’accès de ${name} à UniGuide est suspendu par l’équipe UniGuide : enseignants et étudiants ne peuvent plus utiliser leur espace. Contactez l’équipe UniGuide pour le réactiver.`
            : `Nous vérifions que ${name} est bien un établissement d’enseignement supérieur. Dès la validation, vous pourrez créer vos filières, inviter vos enseignants, et vos étudiants pourront s’inscrire.`}
        </p>
      </div>
    </section>
  )
}
