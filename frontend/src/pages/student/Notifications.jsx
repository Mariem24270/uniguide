import { Bell, CheckCheck } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import Button from '../../components/app/AppButton'
import NotificationRow from '../../components/app/NotificationRow'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import { useAuth } from '../../auth/useAuth'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useToast } from '../../lib/toast'

const filters = [
  { value: 'all', label: 'Toutes' },
  { value: 'unread', label: 'Non lues' },
]

// Ce qui déclenche une notification, selon le rôle — affiché sous le titre.
const intro = {
  student: 'Nouveaux cours, évaluations programmées, notes publiées ou corrigées, messages de classe et décision d’inscription.',
  teacher: 'Messages et commentaires dans vos classes, et informations de votre établissement.',
  admin: 'Demandes d’inscription des étudiants et changements de statut de votre établissement.',
}

export default function Notifications() {
  const { user } = useAuth()
  const [filter, setFilter] = useState('all')
  const { data, error, loading, reload } = useApi(filter === 'unread' ? '/notifications/?unread=1' : '/notifications/')
  const { refreshUnread } = useOutletContext() ?? {}
  const navigate = useNavigate()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  const open = async (n) => {
    if (!n.is_read) {
      try {
        await apiFetch(`/notifications/${n.id}/`, { method: 'PATCH', body: { is_read: true } })
        refreshUnread?.()
      } catch {
        // La navigation reste possible même si le marquage échoue.
      }
    }
    if (n.link) navigate(n.link)
    else reload()
  }

  const readAll = async () => {
    setBusy(true)
    try {
      await apiFetch('/notifications/read-all/', { method: 'POST' })
      reload()
      refreshUnread?.()
    } catch (err) {
      toast({ title: 'Action impossible', description: err.message, tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Notifications"
        actions={
          data?.unread > 0 && (
            <Button variant="secondary" icon={CheckCheck} loading={busy} onClick={readAll}>
              Tout marquer comme lu
            </Button>
          )
        }
      >
        {intro[user?.role] ?? 'Ce qui s’est passé récemment sur votre compte.'}
      </PageHeader>

      <div role="tablist" aria-label="Filtrer" className="inline-flex rounded-lg bg-canvas p-1 ring-1 ring-line">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-md px-3.5 py-1.5 text-[13px] transition-colors ${
              filter === f.value ? 'bg-white font-medium text-ink shadow-xs' : 'text-muted hover:text-ink'
            }`}
          >
            {f.label}
            {f.value === 'unread' && data?.unread > 0 && <span className="tabular ml-1.5 text-subtle">{data.unread}</span>}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data.results.length === 0 ? (
        <EmptyState icon={Bell} title={filter === 'unread' ? 'Tout est lu' : 'Aucune notification pour l’instant'}>
          {filter === 'unread' ? 'Vous êtes à jour.' : 'Vous serez prévenu ici et sur la cloche en haut de l’écran.'}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
          {data.results.map((n) => (
            <li key={n.id}>
              <NotificationRow n={n} onOpen={open} compact />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
