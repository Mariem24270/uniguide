import { SendHorizontal, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { apiFetch } from '../../lib/api'
import { formatRelative } from '../../lib/format'
import Avatar from '../app/Avatar'
import ConfirmDialog from '../app/ConfirmDialog'
import ActionMenu from './ActionMenu'
import { useToast } from '../../lib/toast'

function Comment({ comment, onDelete }) {
  return (
    <li className="group flex gap-3 py-2.5">
      <Avatar user={comment.author} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{comment.author.name}</span>
          {comment.author.role === 'teacher' && (
            <span className="ml-1.5 rounded-full bg-mint/50 px-1.5 py-0.5 text-[0.62rem] font-bold text-forest-700">Enseignant</span>
          )}
          <span className="ml-2 text-xs text-subtle">{formatRelative(comment.created_at)}</span>
        </p>
        <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-forest-900/85">{comment.body}</p>
      </div>
      {comment.can_delete && (
        <div className="opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
          <ActionMenu small label="Actions du commentaire" items={[{ label: 'Supprimer', icon: Trash2, danger: true, onClick: onDelete }]} />
        </div>
      )}
    </li>
  )
}

/** Commentaires de classe sous une annonce ou un cours (visibles par toute la classe). */
export default function CommentThread({ classId, target, comments, onChanged }) {
  const { toast } = useToast()
  const { user } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const visible = expanded || comments.length <= 2 ? comments : comments.slice(-1)

  const send = async (e) => {
    e.preventDefault()
    const text = body.trim()
    if (!text) return
    setSending(true)
    setError('')
    try {
      await apiFetch(`/classes/${classId}/comments/`, { method: 'POST', body: { ...target, body: text } })
      setBody('')
      setExpanded(true)
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setSending(false)
    }
  }

  const remove = async () => {
    setDeleting(true)
    try {
      await apiFetch(`/classes/comments/${toDelete.id}/`, { method: 'DELETE' })
      setToDelete(null)
      toast({ title: 'Commentaire supprimé', tone: 'info' })
      onChanged()
    } catch (err) {
      setError(err.message)
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="border-t border-line px-5 pt-2">
      {comments.length > 0 && (
        <>
          {comments.length > 2 && !expanded && (
            <button type="button" onClick={() => setExpanded(true)} className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-forest-700 hover:underline">
              <Users className="size-4" /> {comments.length} commentaires sur la classe
            </button>
          )}
          {comments.length <= 2 && (
            <p className="mt-1 inline-flex items-center gap-2 text-sm font-semibold text-muted">
              <Users className="size-4" /> {comments.length} commentaire{comments.length > 1 ? 's' : ''} sur la classe
            </p>
          )}
          <ul className="divide-y divide-line">
            {visible.map((c) => (
              <Comment key={c.id} comment={c} onDelete={() => setToDelete(c)} />
            ))}
          </ul>
        </>
      )}
      <form onSubmit={send} className="flex items-center gap-3 py-3">
        <Avatar user={user} size="sm" />
        <label className="sr-only" htmlFor={`comment-${target.post ?? `c${target.course}`}`}>
          Ajouter un commentaire pour la classe
        </label>
        <input
          id={`comment-${target.post ?? `c${target.course}`}`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          placeholder="Ajouter un commentaire pour la classe…"
          className="h-10 min-w-0 flex-1 rounded-full bg-white px-4 text-sm ring-1 ring-line-strong placeholder:text-subtle focus:outline-none focus:ring-2 focus:ring-forest-600"
        />
        <button type="submit" disabled={!body.trim() || sending} aria-label="Publier le commentaire" className="icon-btn text-forest-700 disabled:opacity-35">
          <SendHorizontal className="size-5" />
        </button>
      </form>
      {error && <p role="alert" className="pb-3 text-sm font-semibold text-danger">{error}</p>}
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        busy={deleting}
        danger
        title="Supprimer ce commentaire ?"
        confirmLabel="Supprimer"
      >
        Le commentaire sera définitivement retiré de la classe.
      </ConfirmDialog>
    </div>
  )
}
