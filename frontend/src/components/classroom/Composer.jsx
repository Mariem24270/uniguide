import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { apiFetch } from '../../lib/api'
import Avatar from '../app/Avatar'
import { useToast } from '../../lib/toast'

/** Zone « Annoncer quelque chose à la classe » (enseignant). */
export default function Composer({ classId, onPosted }) {
  const { toast } = useToast()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const publish = async () => {
    setSending(true)
    setError('')
    try {
      await apiFetch(`/classes/${classId}/posts/`, { method: 'POST', body: { body } })
      setBody('')
      setOpen(false)
      toast({ title: 'Annonce publiée', description: 'Les étudiants de la classe sont notifiés.' })
      onPosted()
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-4 rounded-xl bg-white px-5 py-4 text-left text-sm text-muted ring-1 ring-line transition-shadow hover:text-forest-700 hover:shadow-md"
      >
        <Avatar user={user} />
        Annoncer quelque chose à la classe
      </button>
    )
  }

  return (
    <div className="rounded-xl bg-white p-5 shadow-[0_10px_30px_-14px_rgba(6,19,13,0.35)] ring-1 ring-line">
      <label htmlFor="new-post" className="text-xs font-semibold text-forest-700">
        Pour : tous les étudiants de la classe
      </label>
      <textarea
        id="new-post"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={5}
        maxLength={5000}
        autoFocus
        placeholder="Annoncer quelque chose à la classe…"
        className="mt-2 w-full resize-y rounded-xl bg-forest-900/4 p-4 text-[0.95rem] placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-forest-600"
      />
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{error}</p>}
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-subtle">Les étudiants recevront une notification.</p>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
            Annuler
          </button>
          <button type="button" className="btn-primary" disabled={!body.trim() || sending} onClick={publish}>
            {sending ? 'Publication…' : 'Publier'}
          </button>
        </div>
      </div>
    </div>
  )
}
