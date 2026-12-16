import { AnimatePresence, motion } from 'framer-motion'
import { Check, Search } from 'lucide-react'
import { useState } from 'react'
import SubjectMark from '../../../components/app/SubjectMark'
import { plural } from '../../../lib/format'
import { easeOutExpo } from '../../../lib/motion'

const contentLabel = (item, free) =>
  [
    plural(item.documents, 'support'),
    free && item.bank > 0 && plural(item.bank, 'question de l’enseignant', 'questions de l’enseignant'),
  ]
    .filter(Boolean)
    .join(' · ')

/** Sélection du cours (tuiles) puis de la partie à travailler (pastilles). */
export default function SourcePicker({ courses, course, chapter, onCourse, onChapter, free }) {
  const [open, setOpen] = useState(!course)
  const [query, setQuery] = useState('')
  const selected = courses.find((c) => c.id === course)
  const needle = query.trim().toLowerCase()
  const visible =
    selected && !open ? [selected] : courses.filter((c) => `${c.subject} ${c.title}`.toLowerCase().includes(needle))

  const pick = (id) => {
    onCourse(id)
    setOpen(false)
    setQuery('')
  }

  return (
    <div>
      {open && courses.length > 6 && (
        <label className="relative mb-3 block">
          <span className="sr-only">Rechercher un cours</span>
          <Search className="pointer-events-none absolute inset-y-0 left-3 my-auto size-4 text-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un cours"
            className="h-10 w-full rounded-lg bg-white pl-9 pr-3 text-[13.5px] text-ink outline-none ring-1 ring-line placeholder:text-subtle focus:ring-2 focus:ring-brand/30"
          />
        </label>
      )}
      <fieldset>
        <legend className="sr-only">Cours</legend>
        <div className={`grid max-h-[22rem] grid-cols-1 gap-2 overflow-y-auto p-0.5 ${open ? 'sm:grid-cols-2' : ''}`}>
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((c) => {
              const active = c.id === course
              return (
                <motion.div
                  layout
                  key={c.id}
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                  transition={{ duration: 0.32, ease: easeOutExpo }}
                  className={`flex items-center rounded-xl transition-colors has-focus-visible:outline-2 has-focus-visible:outline-sage-600 ${
                    active ? 'bg-sage ring-2 ring-brand' : 'bg-white ring-1 ring-line hover:bg-canvas/60 hover:ring-line-strong'
                  }`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 p-3">
                    <input
                      type="radio"
                      name="course"
                      value={c.id}
                      checked={active}
                      onChange={() => pick(c.id)}
                      onClick={() => active && setOpen(false)}
                      className="sr-only"
                    />
                    <SubjectMark id={c.subject_id} name={c.subject} />
                    <span className="min-w-0 flex-1">
                      <span title={c.title} className="block truncate text-[13.5px] font-medium text-ink">
                        {c.title}
                      </span>
                      <span className="flex gap-1.5 text-[12.5px] text-muted">
                        <span className="truncate">{c.subject}</span>
                        <span className="shrink-0 text-subtle">{contentLabel(c, free && active)}</span>
                      </span>
                    </span>
                  </label>
                  {active && !open && courses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setOpen(true)}
                      className="mr-3 rounded-md px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand/8"
                    >
                      Changer
                    </button>
                  )}
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
        {visible.length === 0 && <p className="py-6 text-center text-[13.5px] text-muted">Aucun cours ne correspond à « {query} ».</p>}
      </fieldset>

      <AnimatePresence initial={false}>
        {selected && !open && (
          <motion.fieldset
            key={selected.id}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.35, ease: easeOutExpo }}
            className="mt-5 min-w-0"
          >
            <legend className="mb-2.5 text-[13px] font-medium text-ink">Partie à travailler</legend>
            <div className="flex flex-wrap gap-2">
              <ChapterChip name="Tout le cours" active={chapter === null} onSelect={() => onChapter(null)} />
              {selected.chapters.map((ch) => (
                <ChapterChip
                  key={ch.id}
                  number={ch.order}
                  name={ch.title}
                  active={chapter === ch.id}
                  empty={ch.documents + (free ? ch.bank : 0) === 0}
                  onSelect={() => onChapter(ch.id)}
                />
              ))}
            </div>
          </motion.fieldset>
        )}
      </AnimatePresence>
    </div>
  )
}

function ChapterChip({ number, name, active, empty, onSelect }) {
  return (
    <label
      className={`inline-flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sage-600 ${
        active
          ? 'bg-brand font-medium text-white'
          : `bg-white ring-1 ring-line hover:bg-canvas hover:ring-line-strong ${empty ? 'text-subtle' : 'text-ink'}`
      }`}
    >
      <input type="radio" name="chapter" checked={active} onChange={onSelect} className="sr-only" />
      {active ? (
        <Check className="size-3.5 shrink-0 text-sun" strokeWidth={3} />
      ) : (
        number != null && <span className="tabular text-[12px] text-subtle">{number}</span>
      )}
      <span className="min-w-0">
        {name}
        {empty && <span className="font-normal opacity-70"> (vide)</span>}
      </span>
    </label>
  )
}
