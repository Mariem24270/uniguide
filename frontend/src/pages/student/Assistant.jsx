import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Bot, KeyRound, MessageSquarePlus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import Avatar from '../../components/app/Avatar'
import Button from '../../components/app/AppButton'
import { Card, CardTitle, EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import SelectField from '../../components/forms/SelectField'
import Markdown from '../../components/student/Markdown'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useConfirm } from '../../lib/confirm'
import { formatRelative } from '../../lib/format'
import { useToast } from '../../lib/toast'

const suggestions = [
  'Résume-moi ce cours en 5 points clés.',
  'Explique-moi simplement la notion la plus difficile du cours.',
  'Donne-moi un exercice avec des indices, sans la solution.',
  'Que dois-je absolument retenir pour l’examen ?',
]

export default function Assistant() {
  const { data, error, loading, reload } = useApi('/coach/conversations/')
  const [params, setParams] = useSearchParams()
  const active = params.get('c')

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Assistant IA" title="Pose tes questions sur tes cours">
        L’assistant lit les PDF du cours choisi et t’explique les notions, étape par étape. Il te guide plutôt que de
        faire le travail à ta place.
      </PageHeader>
      {loading && !data ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data.available ? (
        <Card>
          <CardTitle icon={KeyRound}>Assistant non configuré</CardTitle>
          <p className="text-[14px] leading-relaxed text-muted">
            L’assistant s’appuie sur un modèle d’IA (Claude, d’Anthropic). L’administrateur du serveur doit renseigner{' '}
            <code className="kbd">ANTHROPIC_API_KEY</code> dans <code className="kbd">backend/.env</code>, puis redémarrer
            le serveur.
          </p>
        </Card>
      ) : data.courses.length === 0 ? (
        <EmptyState icon={Bot} title="Aucun cours disponible">
          L’assistant répond à partir des documents de tes cours. Il sera disponible dès qu’un cours sera publié.
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <Sidebar
            data={data}
            active={active}
            onOpen={(id) => setParams(id ? { c: String(id) } : {})}
            onChange={reload}
          />
          {active ? (
            <Chat key={active} id={active} remaining={data.remaining_today} onActivity={reload} />
          ) : (
            <NewConversation
              courses={data.courses}
              onCreated={(c) => {
                reload()
                setParams({ c: String(c.id) })
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}

function Sidebar({ data, active, onOpen, onChange }) {
  const confirm = useConfirm()
  const { toast } = useToast()
  const remove = async (c) => {
    const ok = await confirm({
      title: 'Supprimer cette conversation ?',
      item: { title: c.title },
      description: 'Tes questions et les réponses de l’assistant seront effacées définitivement.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await apiFetch(`/coach/conversations/${c.id}/`, { method: 'DELETE' })
      if (String(c.id) === active) onOpen(null)
      onChange()
    } catch (err) {
      toast({ title: 'Suppression impossible', description: err.message, tone: 'error' })
    }
  }
  return (
    <aside className="space-y-3">
      <Button className="w-full justify-center" icon={MessageSquarePlus} variant={active ? 'secondary' : 'primary'} onClick={() => onOpen(null)}>
        Nouvelle conversation
      </Button>
      {data.conversations.length > 0 && (
        <ul className="space-y-0.5 rounded-xl bg-white p-1.5 ring-1 ring-line">
          {data.conversations.map((c) => {
            const isActive = String(c.id) === active
            return (
              <li key={c.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onOpen(c.id)}
                  className={`w-full rounded-lg px-3 py-2 pr-9 text-left transition ${isActive ? 'bg-sage' : 'hover:bg-canvas'}`}
                >
                  <span className="block truncate text-[13px] font-medium text-ink">{c.title}</span>
                  <span className="block truncate text-[11.5px] text-muted">
                    {c.course.subject} · {formatRelative(c.updated_at)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Supprimer la conversation"
                  onClick={() => remove(c)}
                  className="icon-btn absolute right-1 top-1/2 size-7 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="px-1 text-[11.5px] text-subtle">{data.remaining_today} question(s) restante(s) aujourd’hui.</p>
    </aside>
  )
}

function NewConversation({ courses, onCreated }) {
  const [params] = useSearchParams()
  const preset = courses.find((c) => String(c.id) === params.get('cours'))
  const [course, setCourse] = useState(preset ? String(preset.id) : '')
  const [busy, setBusy] = useState(false)
  const { toast } = useToast()
  const start = async () => {
    setBusy(true)
    try {
      onCreated(await apiFetch('/coach/conversations/', { method: 'POST', body: { course: Number(course) } }))
    } catch (err) {
      toast({ title: 'Impossible de démarrer', description: err.message, tone: 'error' })
      setBusy(false)
    }
  }
  const selected = courses.find((c) => String(c.id) === course)
  return (
    <Card className="flex min-h-[28rem] flex-col items-center justify-center text-center">
      <span className="grid size-12 place-items-center rounded-xl bg-sage">
        <Bot className="size-6 text-brand" />
      </span>
      <h2 className="mt-4 text-lg font-semibold tracking-tight text-ink">Sur quel cours veux-tu travailler ?</h2>
      <p className="mt-1 max-w-md text-[13.5px] text-muted">
        L’assistant lira ses documents avant de te répondre, pour rester fidèle à ce que ton enseignant a vu en cours.
      </p>
      <div className="mt-5 w-full max-w-md text-left">
        <SelectField
          label="Cours"
          placeholder="Choisir un cours…"
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          options={courses.map((c) => ({ value: String(c.id), label: `${c.subject} — ${c.title}` }))}
        />
        {selected && selected.documents === 0 && (
          <p className="mt-2 text-[12.5px] text-muted">
            Ce cours n’a pas encore de PDF : l’assistant répondra de façon générale, sans s’appuyer sur le cours.
          </p>
        )}
        <Button className="mt-4 w-full justify-center" disabled={!course} loading={busy} onClick={start}>
          Commencer
        </Button>
      </div>
    </Card>
  )
}

function Chat({ id, remaining, onActivity }) {
  const { user } = useAuth()
  const { data, error, loading, reload } = useApi(`/coach/conversations/${id}/`)
  const [messages, setMessages] = useState(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const endRef = useRef(null)
  const list = messages ?? data?.messages ?? []

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [list.length, sending])

  const send = async (text) => {
    const content = text.trim()
    if (!content || sending) return
    setSendError('')
    setSending(true)
    const optimistic = { id: `tmp-${Date.now()}`, role: 'user', content }
    setMessages([...list, optimistic])
    setDraft('')
    try {
      const res = await apiFetch(`/coach/conversations/${id}/messages/`, { method: 'POST', body: { content } })
      setMessages([...list, res.question, res.answer])
      onActivity()
    } catch (err) {
      setMessages(list)
      setDraft(content)
      setSendError(err.message)
    } finally {
      setSending(false)
    }
  }

  if (loading && !data) return <PageSkeleton />
  if (error) return <ErrorState error={error} onRetry={reload} />

  return (
    <section className="flex h-[calc(100vh-15rem)] min-h-[30rem] flex-col overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-line">
      <header className="flex items-center gap-3 border-b border-line px-5 py-3">
        <span className="grid size-8 place-items-center rounded-lg bg-sage">
          <Bot className="size-4 text-brand" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-medium text-ink">{data.course.title}</p>
          <p className="truncate text-[12px] text-muted">{data.course.subject}</p>
        </div>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5" aria-live="polite">
        {list.length === 0 && (
          <div className="mx-auto max-w-lg pt-6 text-center">
            <p className="text-[14px] text-muted">Par où commencer ? Quelques idées :</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-lg bg-canvas px-3 py-2.5 text-left text-[13px] text-ink ring-1 ring-line transition hover:bg-sage hover:ring-sage-600/30"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <AnimatePresence initial={false}>
          {list.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
              {m.role === 'user' ? (
                <Avatar user={user} size="xs" />
              ) : (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand">
                  <Bot className="size-3.5 text-white" />
                </span>
              )}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed ${
                  m.role === 'user' ? 'rounded-tr-md bg-brand text-white' : 'rounded-tl-md bg-canvas text-ink ring-1 ring-line'
                }`}
              >
                {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown text={m.content} />}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {sending && (
          <div className="flex gap-3" role="status" aria-label="L’assistant rédige sa réponse">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand">
              <Bot className="size-3.5 text-white" />
            </span>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-md bg-canvas px-4 py-3 ring-1 ring-line">
              {[0, 1, 2].map((d) => (
                <span key={d} className="size-1.5 animate-bounce rounded-full bg-subtle" style={{ animationDelay: `${d * 150}ms` }} />
              ))}
              <span className="ml-2 text-[12.5px] text-muted">Lecture du cours…</span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
        }}
        className="border-t border-line p-3"
      >
        {sendError && <p className="mb-2 px-1 text-[12.5px] text-danger">{sendError}</p>}
        <div className="flex items-end gap-2 rounded-xl bg-canvas p-1.5 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand/30">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(draft)
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={remaining > 0 ? 'Pose ta question… (Entrée pour envoyer, Maj+Entrée pour aller à la ligne)' : 'Limite quotidienne atteinte'}
            disabled={remaining <= 0}
            aria-label="Ta question"
            className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-2.5 py-2 text-[14px] text-ink outline-none placeholder:text-subtle"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending || remaining <= 0}
            aria-label="Envoyer"
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand text-white transition hover:bg-brand-hover disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-subtle">L’IA peut se tromper : vérifie avec ton cours et ton enseignant.</p>
      </form>
    </section>
  )
}
