import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import { formatRelative } from '../../lib/format'
import Avatar from '../app/Avatar'
import ConfirmDialog from '../app/ConfirmDialog'
import ActionMenu from './ActionMenu'
import CommentThread from './CommentThread'
import { useToast } from '../../lib/toast'

/** Annonce de l'enseignant dans le flux, modifiable et supprimable par lui. */
export default function PostCard({ post, classId, onChanged }) {
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(post.body)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  const save = async () => {
    if (!draft.trim()) return
    setSaving(true)
    setError('')
    try {
      await apiFetch(`/classes/posts/${post.id}/`, { method: 'PATCH', body: { body: draft } })
      setEditing(false)
      toast('Annonce modifiée')
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setSaving(true)
    try {
      await apiFetch(`/classes/posts/${post.id}/`, { method: 'DELETE' })
      setConfirm(false)
      toast({ title: 'Annonce supprimée', tone: 'info' })
      onChanged()
    } catch (err) {
      setError(err.message)
      setConfirm(false)
      setSaving(false)
    }
  }

  return (
    <article className="rounded-xl bg-white ring-1 ring-line">
      <header className="flex items-center gap-3 px-5 pt-4">
        <Avatar user={post.author} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{post.author.name}</p>
          <p className="text-xs text-muted">
            {formatRelative(post.created_at)}
            {post.edited && ' · modifiée'}
          </p>
        </div>
        {post.can_edit && (
          <ActionMenu
            label="Actions de l’annonce"
            items={[
              { label: 'Modifier', icon: Pencil, onClick: () => { setDraft(post.body); setEditing(true) } },
              { label: 'Supprimer', icon: Trash2, danger: true, onClick: () => setConfirm(true) },
            ]}
          />
        )}
      </header>
      <div className="px-5 pb-4 pt-3">
        {editing ? (
          <div>
            <label htmlFor={`edit-${post.id}`} className="sr-only">Modifier l’annonce</label>
            <textarea
              id={`edit-${post.id}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={4}
              maxLength={5000}
              autoFocus
              className="w-full resize-y rounded-xl bg-forest-900/4 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>Annuler</button>
              <button type="button" className="btn-primary" disabled={!draft.trim() || saving} onClick={save}>
                Enregistrer
              </button>
            </div>
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">{post.body}</p>
        )}
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-danger">{error}</p>}
      </div>
      <CommentThread classId={classId} target={{ post: post.id }} comments={post.comments} onChanged={onChanged} />
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={remove}
        busy={saving}
        danger
        title="Supprimer cette annonce ?"
        confirmLabel="Supprimer"
      >
        L’annonce et ses commentaires seront supprimés pour toute la classe.
      </ConfirmDialog>
    </article>
  )
}
