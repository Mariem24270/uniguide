import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import Button from '../../../components/app/AppButton'
import { apiFetch } from '../../../lib/api'
import { useConfirm } from '../../../lib/confirm'
import { useToast } from '../../../lib/toast'
import { quizState, quizSubjectTitle } from '../quizUtils'
import QuizCard from './QuizCard'

const PAGE = 6
const filters = [
  { value: 'all', label: 'Tous' },
  { value: 'new', label: 'Non commencés' },
  { value: 'started', label: 'En cours' },
  { value: 'done', label: 'Terminés' },
]

/** Bibliothèque personnelle : filtrer, reprendre, consulter, recommencer, supprimer. */
export default function QuizLibrary({ quizzes, base, onChange, onCreate }) {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const { toast } = useToast()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [busy, setBusy] = useState(null)

  const counts = { all: quizzes.length }
  for (const q of quizzes) counts[quizState(q)] = (counts[quizState(q)] ?? 0) + 1
  const needle = query.trim().toLowerCase()
  const matches = quizzes.filter(
    (q) =>
      (filter === 'all' || quizState(q) === filter) &&
      `${q.title} ${q.course.subject} ${q.course.title} ${q.chapter?.title ?? ''}`.toLowerCase().includes(needle),
  )
  const visible = matches.slice(0, limit)

  const remove = async (quiz) => {
    const ok = await confirm({
      title: 'Supprimer ce QCM ?',
      item: { title: quizSubjectTitle(quiz), meta: quiz.course.subject },
      description: quiz.submitted_at ? 'Les questions, la correction et le score seront effacés.' : 'Les questions et les réponses seront effacées.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await apiFetch(`/quizzes/${quiz.id}/`, { method: 'DELETE' })
      toast({ title: 'QCM supprimé' })
      onChange()
    } catch (err) {
      toast({ title: 'Suppression impossible', description: err.message, tone: 'error' })
    }
  }

  const retake = async (quiz) => {
    setBusy(quiz.id)
    try {
      const next = await apiFetch(`/quizzes/${quiz.id}/retake/`, { method: 'POST' })
      navigate(`${base}/${next.id}`)
    } catch (err) {
      toast({ title: 'Impossible de recommencer', description: err.message, tone: 'error' })
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby="library-title">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h2 id="library-title" className="font-display text-[1.4rem] font-semibold text-ink">
          Mes QCM
        </h2>
        {quizzes.length > PAGE && (
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">Rechercher un QCM</span>
            <Search className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => (setQuery(e.target.value), setLimit(PAGE))}
              placeholder="Rechercher un QCM"
              className="h-9 w-full rounded-lg bg-white pl-9 pr-3 text-[13px] text-ink outline-none ring-1 ring-line placeholder:text-subtle focus:ring-2 focus:ring-brand/30"
            />
          </label>
        )}
      </div>

      {quizzes.length === 0 ? (
        <EmptyLibrary onCreate={onCreate} />
      ) : (
        <>
          <div className="-mx-4 mt-3 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-6 border-b border-line" role="group" aria-label="Filtrer par état">
              {filters.map((f) => {
                const active = f.value === filter
                return (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => (setFilter(f.value), setLimit(PAGE))}
                    className={`relative flex items-center gap-1.5 py-3 text-[13.5px] transition-colors ${
                      active ? 'font-medium text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {f.label}
                    <span className="tabular text-[12px] text-subtle">{counts[f.value] ?? 0}</span>
                    {active && (
                      <motion.span
                        layoutId="quiz-filter"
                        transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                        className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="py-14 text-center text-[14px] text-muted">
              {needle ? `Aucun QCM ne correspond à « ${query.trim()} ».` : 'Aucun QCM dans cette catégorie.'}
            </p>
          ) : (
            <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence initial={false} mode="popLayout">
                {visible.map((q) => (
                  <QuizCard key={q.id} quiz={q} base={base} onRetake={retake} onRemove={remove} busy={busy === q.id} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          {matches.length > limit && (
            <div className="mt-6 text-center">
              <Button variant="secondary" onClick={() => setLimit((n) => n + PAGE)}>
                Afficher plus ({matches.length - limit})
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function EmptyLibrary({ onCreate }) {
  return (
    <div className="mt-4 grid grid-cols-1 items-center gap-8 overflow-hidden rounded-2xl bg-canvas p-7 ring-1 ring-line sm:p-10 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="max-w-md">
        <h3 className="text-[1.15rem] font-semibold tracking-tight text-ink">
          Ton premier QCM t’attend
        </h3>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Chaque QCM est conservé ici. Tu peux t’arrêter au milieu, reprendre plus tard, revoir les corrections et recommencer pour progresser.
        </p>
        <Button icon={ArrowUp} onClick={onCreate} className="mt-5">
          Créer mon premier QCM
        </Button>
      </div>
      {/* Silhouette de fiches : aucune donnée, seulement la forme de ce qui viendra. */}
      <div aria-hidden="true" className="relative mx-auto hidden h-36 w-60 md:block">
        {[
          'left-0 top-5 -rotate-6',
          'right-0 top-5 rotate-6',
          'inset-x-0 top-0 mx-auto',
        ].map((pos, i) => (
          <div key={pos} className={`absolute h-32 w-36 rounded-xl bg-white p-4 ring-1 ring-line ${i === 2 ? 'shadow-pop' : 'shadow-sm'} ${pos}`}>
            <span className={`block size-5 rounded-md ${i === 2 ? 'bg-sun' : 'bg-sage'}`} />
            <span className="mt-3 block h-1.5 w-full rounded-full bg-line-strong" />
            <span className="mt-2 block h-1.5 w-2/3 rounded-full bg-line" />
            <span className={`mt-5 block h-4 w-16 rounded-md ${i === 2 ? 'bg-brand' : 'bg-line'}`} />
          </div>
        ))}
      </div>
    </div>
  )
}
