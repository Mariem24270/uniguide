import { motion } from 'framer-motion'
import { BookOpen, CalendarCheck, Check, ListChecks, RefreshCw, Target } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import Button from '../../components/app/AppButton'
import { EmptyState, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { useToast } from '../../lib/toast'

const kindStyle = {
  review: { icon: BookOpen, tone: 'bg-sage text-sage-600', cta: 'Ouvrir le cours' },
  practice: { icon: ListChecks, tone: 'bg-honey/60 text-honey-600', cta: 'Faire un QCM' },
  exam: { icon: Target, tone: 'bg-rose text-[#a8432f]', cta: 'Préparer' },
}
const budgets = [
  { value: 45, label: '45 min' },
  { value: 90, label: '1 h 30' },
  { value: 135, label: '2 h 15' },
  { value: 180, label: '3 h' },
]
const weekdays = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

function sessionLink(s) {
  if (s.kind === 'practice' && s.course) return `/etudiant/qcm?cours=${s.course.id}${s.chapter ? `&chapitre=${s.chapter.id}` : ''}`
  if (s.course) return `/etudiant/cours/${s.course.id}`
  return '/etudiant/diagnostic'
}

export default function Planning() {
  const { data, error, loading, reload } = useApi('/coach/planning/')
  const [plan, setPlan] = useState(null)
  const current = plan ?? data

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Planning" title="Ton planning de révision">
        Construit chaque jour à partir de tes évaluations à venir, de tes moyennes et des chapitres de tes cours. Chaque
        séance explique pourquoi elle est proposée.
      </PageHeader>
      {loading && !current ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : current ? (
        <PlanView plan={current} onPlan={setPlan} />
      ) : null}
    </div>
  )
}

function PlanView({ plan, onPlan }) {
  const { toast } = useToast()
  const [prefs, setPrefs] = useState(plan.preferences)
  const [saving, setSaving] = useState(false)
  const sessions = plan.sessions
  const done = sessions.filter((s) => s.done).length
  const days = groupByDay(sessions)

  const savePrefs = async (next) => {
    setPrefs(next)
    setSaving(true)
    try {
      onPlan(await apiFetch('/coach/planning/', { method: 'POST', body: next }))
      toast({ title: 'Planning recalculé', tone: 'success' })
    } catch (err) {
      toast({ title: 'Impossible de recalculer', description: err.message, tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (s) => {
    const updated = { ...plan, sessions: sessions.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) }
    onPlan(updated)
    try {
      await apiFetch(`/coach/sessions/${s.id}/`, { method: 'PATCH', body: { done: !s.done } })
      if (!s.done) toast({ title: 'Séance terminée, bravo !', tone: 'success' })
    } catch (err) {
      onPlan(plan)
      toast({ title: 'Action impossible', description: err.message, tone: 'error' })
    }
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-xl bg-white p-4 shadow-xs ring-1 ring-line sm:p-5">
        <div className="flex flex-wrap items-end gap-5">
          <div>
            <p className="mb-1.5 text-[12.5px] font-medium text-ink">Temps de révision par jour</p>
            <div className="inline-flex rounded-lg bg-canvas p-1 ring-1 ring-line">
              {budgets.map((b) => (
                <button
                  key={b.value}
                  type="button"
                  disabled={saving}
                  aria-pressed={prefs.minutes_per_day === b.value}
                  onClick={() => savePrefs({ ...prefs, minutes_per_day: b.value })}
                  className={`rounded-md px-3 py-1.5 text-[13px] transition ${
                    prefs.minutes_per_day === b.value ? 'bg-white font-medium text-ink shadow-xs ring-1 ring-line' : 'text-muted hover:text-ink'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-medium text-ink">Jour de repos</span>
            <select
              value={prefs.rest_day ?? ''}
              disabled={saving}
              onChange={(e) => savePrefs({ ...prefs, rest_day: e.target.value === '' ? null : Number(e.target.value) })}
              className="h-9 rounded-lg bg-white pl-3 pr-8 text-[13px] ring-1 ring-line outline-none focus:ring-2 focus:ring-brand/30"
            >
              <option value="">Aucun</option>
              {weekdays.map((d, i) => (
                <option key={d} value={i}>
                  {d}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="tabular text-lg font-semibold text-ink">
              {done}/{sessions.length}
            </p>
            <p className="text-[12px] text-muted">séances faites cette semaine</p>
          </div>
          <Button variant="secondary" icon={RefreshCw} loading={saving} onClick={() => savePrefs(prefs)}>
            Recalculer
          </Button>
        </div>
      </section>

      {sessions.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Rien à planifier pour l’instant">
          Aucune matière n’est encore rattachée à ton semestre. Le planning se remplira dès que tes cours seront publiés.
        </EmptyState>
      ) : (
        <div className="space-y-5">
          {days.map(([date, items], di) => (
            <motion.section key={date} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: di * 0.03 }}>
              <h2 className="mb-2 flex items-center gap-2 text-[13.5px] font-medium capitalize text-ink">
                {date === plan.today ? 'Aujourd’hui' : dayFmt.format(new Date(`${date}T12:00:00`))}
                <span className="text-[12px] font-normal normal-case text-subtle">
                  {items.reduce((t, s) => t + s.minutes, 0)} min
                </span>
              </h2>
              <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {items.map((s) => (
                  <SessionCard key={s.id} s={s} onToggle={() => toggle(s)} />
                ))}
              </ul>
            </motion.section>
          ))}
        </div>
      )}
      {plan.last_week.planned > 0 && (
        <p className="text-[12.5px] text-subtle">
          La semaine dernière : {plan.last_week.done} séance(s) faite(s) sur {plan.last_week.planned}.
        </p>
      )}
    </div>
  )
}

function SessionCard({ s, onToggle }) {
  const k = kindStyle[s.kind]
  const Icon = k.icon
  return (
    <li className={`flex gap-3 rounded-xl bg-white p-3.5 ring-1 transition ${s.done ? 'ring-line opacity-60' : 'shadow-xs ring-line'}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={s.done}
        aria-label={s.done ? 'Marquer comme non faite' : 'Marquer comme faite'}
        onClick={onToggle}
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md ring-1 transition ${
          s.done ? 'bg-brand text-white ring-brand' : 'bg-white ring-line-strong hover:ring-brand'
        }`}
      >
        {s.done && <Check className="size-3.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${k.tone}`}>
            <Icon className="size-3" /> {s.kind_label}
          </span>
          <span className="tabular text-[11.5px] text-subtle">{s.minutes} min</span>
        </div>
        <p className={`mt-1.5 truncate text-[14px] font-medium text-ink ${s.done ? 'line-through' : ''}`}>{s.subject.name}</p>
        {s.chapter && (
          <p className="truncate text-[12.5px] text-muted">
            Chapitre {s.chapter.order} — {s.chapter.title}
          </p>
        )}
        {s.reason && <p className="mt-1 text-[12px] text-subtle">{s.reason}</p>}
        {!s.done && (
          <Link to={sessionLink(s)} className="mt-2 inline-block text-[12.5px] font-medium text-brand hover:underline">
            {k.cta} →
          </Link>
        )}
      </div>
    </li>
  )
}

function groupByDay(sessions) {
  const map = new Map()
  for (const s of sessions) {
    if (!map.has(s.date)) map.set(s.date, [])
    map.get(s.date).push(s)
  }
  return [...map.entries()]
}
