import { motion } from 'framer-motion'
import { Bell, BookOpen, CheckCheck, ClipboardList, Clock, Info } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatRelative } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'

const kinds = {
  course: { icon: BookOpen, tone: 'bg-mint' },
  grade: { icon: ClipboardList, tone: 'bg-sun' },
  reminder: { icon: Clock, tone: 'bg-coral' },
  info: { icon: Info, tone: 'bg-forest-900/10' },
}

const filters = [
  { value: 'all', label: 'Toutes' },
  { value: 'unread', label: 'Non lues' },
]

export default function Notifications() {
  const [filter, setFilter] = useState('all')
  const { data, error, loading, reload } = useApi(filter === 'unread' ? '/notifications/?unread=1' : '/notifications/')
  const { refreshUnread } = useOutletContext() ?? {}
  const navigate = useNavigate()
  const [actionError, setActionError] = useState(null)

  const after = () => {
    reload()
    refreshUnread?.()
  }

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
    else after()
  }

  const readAll = async () => {
    setActionError(null)
    try {
      await apiFetch('/notifications/read-all/', { method: 'POST' })
      after()
    } catch (err) {
      setActionError(err)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Notifications"
        title="Ce qui s’est passé récemment."
        actions={
          data?.unread > 0 && (
            <button
              type="button"
              onClick={readAll}
              className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-2 text-sm font-bold text-cream"
            >
              <CheckCheck className="size-4" /> Tout marquer comme lu
            </button>
          )
        }
      >
        Nouveaux cours, nouvelles notes et rappels.
      </PageHeader>

      <div role="tablist" aria-label="Filtrer" className="inline-flex rounded-full bg-ink/5 p-1">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
              filter === f.value ? 'bg-brand text-white' : 'text-muted hover:text-forest-900'
            }`}
          >
            {f.label}
            {f.value === 'unread' && data?.unread > 0 ? ` (${data.unread})` : ''}
          </button>
        ))}
      </div>

      {actionError && <ErrorState error={actionError} />}

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data && data.results.length === 0 ? (
        <EmptyState icon={Bell} title={filter === 'unread' ? 'Tout est lu' : 'Aucune notification'}>
          {filter === 'unread' ? 'Tu es à jour.' : 'Tu seras prévenu dès qu’un cours ou une note sera publié.'}
        </EmptyState>
      ) : data ? (
        <ul className="space-y-2.5">
          {data.results.map((n, i) => {
            const { icon: Icon, tone } = kinds[n.kind] ?? kinds.info
            return (
              <motion.li
                key={n.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.45, ease: easeOutExpo }}
              >
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={`flex w-full items-start gap-4 rounded-xl p-4 text-left ring-2 transition hover:-translate-y-0.5 ${
                    n.is_read ? 'bg-white/60 ring-forest-900/8' : 'bg-white ring-forest-900/20'
                  }`}
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                    <Icon className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.is_read ? 'font-semibold text-muted' : 'font-bold'}`}>
                      {n.title}
                    </span>
                    {n.message && <span className="mt-0.5 block text-sm text-muted">{n.message}</span>}
                    <span className="mt-1 block text-xs text-subtle">{formatRelative(n.created_at)}</span>
                  </span>
                  {!n.is_read && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-coral" aria-label="Non lue" />}
                </button>
              </motion.li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
