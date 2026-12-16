import { Link2, Power, Search, Users } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import CopyField from '../../components/app/CopyField'
import Dialog from '../../components/app/Dialog'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import { useAuth } from '../../auth/useAuth'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatDate, formatRelative } from '../../lib/format'
import { useConfirm } from '../../lib/confirm'

const roles = [
  { value: '', label: 'Tous' },
  { value: 'student', label: 'Étudiants' },
  { value: 'teacher', label: 'Enseignants' },
  { value: 'admin', label: 'Administrateurs' },
  { value: 'superadmin', label: 'Super-admins' },
]

export default function PlatformUsers() {
  const confirm = useConfirm()
  const { user: me } = useAuth()
  const [params, setParams] = useSearchParams()
  const role = params.get('role') ?? ''
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const search = new URLSearchParams()
  if (role) search.set('role', role)
  if (query) search.set('q', query)
  const { data, error, loading, reload } = useApi(`/superadmin/users/?${search}`)
  const [actionError, setActionError] = useState('')
  const [link, setLink] = useState(null)

  const newLink = async (u) => {
    const ok = await confirm({
      title: 'Créer un nouveau lien d’invitation ?',
      item: { title: `${u.first_name} ${u.last_name}`.trim() || u.email, meta: u.email },
      description: 'L’ancien lien cessera de fonctionner immédiatement.',
      confirmLabel: 'Créer le lien',
      icon: Link2,
    })
    if (!ok) return
    setActionError('')
    try {
      const { invite_url } = await apiFetch(`/superadmin/users/${u.id}/invitation/`, { method: 'POST' })
      setLink({ user: u, url: invite_url })
    } catch (err) {
      setActionError(err.message)
    }
  }

  const toggle = async (u) => {
    if (
      u.is_active &&
      !(await confirm({
        title: 'Désactiver ce compte ?',
        item: { title: `${u.first_name} ${u.last_name}`.trim() || u.email, meta: u.email },
        description: 'Cette personne ne pourra plus se connecter. Vous pourrez réactiver le compte à tout moment.',
        confirmLabel: 'Désactiver',
        icon: Power,
        danger: true,
      }))
    )
      return
    setActionError('')
    try {
      await apiFetch(`/superadmin/users/${u.id}/`, { method: 'PATCH', body: { is_active: !u.is_active } })
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Utilisateurs" title="Tous les comptes UniGuide.">
        Recherchez un compte et désactivez-le en cas d’abus.
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Rôle" className="inline-flex flex-wrap gap-1 rounded-full bg-ink/5 p-1">
          {roles.map((r) => (
            <button
              key={r.value}
              type="button"
              role="tab"
              aria-selected={role === r.value}
              onClick={() => setParams(r.value ? { role: r.value } : {}, { replace: true })}
              className={`rounded-full px-4 py-1.5 text-sm font-bold ${role === r.value ? 'bg-brand text-white' : 'text-muted hover:text-forest-900'}`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <form
          className="relative min-w-60 flex-1 sm:max-w-80"
          onSubmit={(e) => {
            e.preventDefault()
            setQuery(input.trim())
          }}
        >
          <label>
            <span className="sr-only">Rechercher un utilisateur</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nom ou e-mail, puis Entrée"
              className="w-full rounded-full bg-white py-2.5 pl-10 pr-4 text-sm ring-1 ring-line outline-none focus:ring-forest-900"
            />
          </label>
        </form>
      </div>
      {actionError && <ErrorState error={{ message: actionError }} />}
      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data?.results.length ? (
        <EmptyState icon={Users} title="Aucun utilisateur">
          Aucun compte ne correspond à cette recherche.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
          <table className="w-full min-w-[48rem] text-sm">
            <caption className="sr-only">Utilisateurs</caption>
            <thead>
              <tr className="border-b-2 border-line text-left text-xs font-bold uppercase tracking-wider text-subtle">
                <th scope="col" className="px-5 py-3">Utilisateur</th>
                <th scope="col" className="px-3 py-3">Rôle</th>
                <th scope="col" className="px-3 py-3">Établissement</th>
                <th scope="col" className="px-3 py-3">Inscription · connexion</th>
                <th scope="col" className="px-5 py-3 text-right">Compte</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.results.map((u) => {
                const locked = u.id === me.id || u.role === 'superadmin'
                return (
                  <tr key={u.id} className={u.is_active ? '' : 'opacity-55'}>
                    <td className="px-5 py-3">
                      <p className="font-bold">{`${u.first_name} ${u.last_name}`.trim() || '—'}</p>
                      <p className="text-xs text-muted">
                        {u.email}
                        {u.has_google && ' · Google'}
                      </p>
                    </td>
                    <td className="px-3 py-3">{u.role_label}</td>
                    <td className="px-3 py-3 text-muted">{u.institution ?? '—'}</td>
                    <td className="px-3 py-3 text-xs text-muted">
                      {formatDate(u.date_joined, true)}
                      <br />
                      {!u.activated ? (
                        <span className="font-bold text-sun-600">invitation en attente</span>
                      ) : u.last_login ? (
                        formatRelative(u.last_login)
                      ) : (
                        'jamais connecté'
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!u.activated && u.role !== 'student' && (
                        <button
                          type="button"
                          onClick={() => newLink(u)}
                          className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-xs font-medium text-white"
                        >
                          <Link2 className="size-3.5" /> Lien d’invitation
                        </button>
                      )}
                      <br className={!u.activated && u.role !== 'student' ? '' : 'hidden'} />
                      {locked ? (
                        <span className="text-xs font-semibold text-subtle">—</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggle(u)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-2 ${
                            u.is_active ? 'text-danger ring-coral hover:bg-coral/20' : 'text-forest-600 ring-forest-500 hover:bg-mint/30'
                          }`}
                        >
                          <Power className="size-3.5" /> {u.is_active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {data.total > data.results.length && (
            <p className="border-t-2 border-line px-5 py-3 text-xs text-muted">
              {data.results.length} affichés sur {data.total} : affinez la recherche.
            </p>
          )}
        </div>
      )}
      <Dialog
        open={Boolean(link)}
        onClose={() => setLink(null)}
        icon={Link2}
        title="Lien d’invitation"
        description={
          link
            ? `Transmettez ce lien à ${link.user.first_name} ${link.user.last_name} (${link.user.email}). Il est valable 7 jours, et l’ancien lien ne fonctionne plus.`
            : ''
        }
      >
        {link && <CopyField value={link.url} label="Lien à copier" />}
      </Dialog>
    </div>
  )
}
