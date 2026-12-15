import { Building2, Search } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import InstitutionCard from '../../components/platform/InstitutionCard'
import { useApi } from '../../hooks/useApi'

const filters = [
  { value: '', label: 'Tous' },
  { value: 'pending', label: 'En attente' },
  { value: 'active', label: 'Actifs' },
  { value: 'suspended', label: 'Suspendus' },
]

export default function PlatformInstitutions() {
  const [params, setParams] = useSearchParams()
  const status = params.get('statut') ?? ''
  const [query, setQuery] = useState('')
  const { data, error, loading, reload } = useApi(`/superadmin/institutions/${status ? `?status=${status}` : ''}`)
  const q = query.trim().toLowerCase()
  const list = (data ?? []).filter((i) => !q || i.name.toLowerCase().includes(q))

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Établissements" title="Tous les établissements.">
        Validez les nouvelles inscriptions, suspendez ou réactivez un établissement.
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Statut" className="inline-flex flex-wrap gap-1 rounded-full bg-ink/5 p-1">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={status === f.value}
              onClick={() => setParams(f.value ? { statut: f.value } : {}, { replace: true })}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${status === f.value ? 'bg-brand text-white' : 'text-muted hover:text-forest-900'}`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="relative min-w-60 flex-1 sm:max-w-80">
          <span className="sr-only">Rechercher</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un établissement…"
            className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm ring-1 ring-line outline-none focus:ring-forest-900"
          />
        </label>
      </div>
      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Building2} title="Aucun établissement">
          Aucun établissement ne correspond à ce filtre.
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {list.map((inst) => (
            <InstitutionCard key={inst.id} institution={inst} onChanged={reload} />
          ))}
        </ul>
      )}
    </div>
  )
}
