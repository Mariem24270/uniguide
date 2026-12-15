import { Clock } from 'lucide-react'

/** Affiché tant que l'équipe UniGuide n'a pas validé l'établissement. */
export default function PendingNotice({ institution }) {
  return (
    <section className="flex flex-wrap items-start gap-4 rounded-xl bg-honey/40 p-5 ring-1 ring-honey-600/25">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-[#8a6a0c] ring-1 ring-honey-600/25">
        <Clock className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[14px] font-semibold">Établissement en attente de validation</h2>
        <p className="mt-1 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Nous vérifions que {institution?.name ?? 'votre établissement'} est bien un établissement d’enseignement
          supérieur. Dès la validation, vous pourrez créer vos filières, inviter vos enseignants, et vos étudiants
          pourront s’inscrire.
        </p>
      </div>
    </section>
  )
}
