import { Ban, Building2, CheckCircle2, LoaderCircle, Mail, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import { formatDate } from '../../lib/format'
import { useConfirm } from '../../lib/confirm'

const statusStyles = {
  pending: 'bg-sun',
  active: 'bg-mint',
  suspended: 'bg-coral',
}

/** Fiche d'un établissement avec les actions de validation / suspension. */
export default function InstitutionCard({ institution: inst, onChanged }) {
  const confirm = useConfirm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const setStatus = async (status) => {
    const verb = status === 'active' ? (inst.status === 'pending' ? 'Valider' : 'Réactiver') : 'Suspendre'
    const suspend = status === 'suspended'
    const ok = await confirm({
      title: `${verb} cet établissement ?`,
      item: { title: inst.name },
      description: suspend
        ? 'Ses enseignants et son administrateur ne pourront plus utiliser leur espace. Vous pourrez le réactiver à tout moment.'
        : 'Son administrateur et ses enseignants auront accès à leur espace.',
      confirmLabel: verb,
      icon: suspend ? Ban : CheckCircle2,
      danger: suspend,
    })
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      await apiFetch(`/superadmin/institutions/${inst.id}/`, { method: 'PATCH', body: { status } })
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="grid gap-4 rounded-xl bg-white p-5 ring-1 ring-line lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center">
      <div className="flex min-w-0 gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sage text-sage-600">
          <Building2 className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-bold leading-tight">{inst.name}</p>
          <p className="text-xs text-muted">
            {inst.type_label}
            {inst.address && ` · ${inst.address}`}
            {inst.created_at && ` · inscrit le ${formatDate(inst.created_at, true)}`}
          </p>
          <span className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[0.7rem] font-bold ${statusStyles[inst.status]}`}>
            {inst.status_label}
          </span>
        </div>
      </div>
      <div className="text-sm">
        {inst.managers.length ? (
          inst.managers.map((m) => (
            <p key={m.email} className="truncate">
              <span className="font-bold">{m.name || 'Administrateur'}</span>
              {m.job_title && <span className="text-muted"> · {m.job_title}</span>}
              <a href={`mailto:${m.email}`} className="flex items-center gap-1.5 text-xs text-forest-600 hover:underline">
                <Mail className="size-3" /> {m.email}
              </a>
            </p>
          ))
        ) : (
          <p className="text-subtle">Aucun administrateur</p>
        )}
        <p className="mt-1 text-xs text-muted">
          {inst.programs} filière(s) · {inst.teachers} enseignant(s) · {inst.students} étudiant(s)
        </p>
      </div>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {busy && <LoaderCircle className="size-5 animate-spin self-center text-forest-600" />}
        {inst.status !== 'active' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setStatus('active')}
            className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
          >
            {inst.status === 'pending' ? <CheckCircle2 className="size-4 text-sun" /> : <RotateCcw className="size-4" />}
            {inst.status === 'pending' ? 'Valider' : 'Réactiver'}
          </button>
        )}
        {inst.status !== 'suspended' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setStatus('suspended')}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-danger ring-2 ring-coral hover:bg-coral/20 disabled:opacity-50"
          >
            <Ban className="size-4" /> Suspendre
          </button>
        )}
      </div>
      {error && <p className="text-sm font-semibold text-danger lg:col-span-3">{error}</p>}
    </li>
  )
}
