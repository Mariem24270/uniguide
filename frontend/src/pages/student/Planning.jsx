import { motion } from 'framer-motion'
import { ArrowRight, CalendarCheck, Clock } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/app/AppButton'
import { EmptyState, ErrorState, Skeleton } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { apiFetch } from '../../lib/api'
import { plural } from '../../lib/format'
import { easeOutExpo } from '../../lib/motion'
import { useToast } from '../../lib/toast'
import AvailabilityDialog from './planning/AvailabilityDialog'
import DayAgenda from './planning/DayAgenda'
import SessionDialog from './planning/SessionDialog'
import { dayLabel, sayTime, sessionTitle } from './planning/time'
import WeekBalance from './planning/WeekBalance'
import WeekGrid from './planning/WeekGrid'
import { formatMinutes, kindStyle, sessionLink } from './sessions'

const rise = (i = 0) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: i * 0.06, duration: 0.55, ease: easeOutExpo },
})

/** Emploi du temps de révision : la semaine réelle, heure par heure, ajustable par l'étudiant. */
export default function Planning() {
  const { data, error, loading, reload } = useApi('/coach/planning/')
  const { toast } = useToast()
  const wide = useMediaQuery('(min-width: 1024px)')
  const [edited, setEdited] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [settings, setSettings] = useState(false)
  const plan = edited ?? data
  const opened = plan?.sessions.find((s) => s.id === openId)

  const replace = (session) =>
    setEdited((p) => ({
      ...(p ?? plan),
      sessions: (p ?? plan).sessions
        .map((s) => (s.id === session.id ? session : s))
        .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`)),
    }))

  const toggle = async (s) => {
    replace({ ...s, done: !s.done })
    try {
      await apiFetch(`/coach/sessions/${s.id}/`, { method: 'PATCH', body: { done: !s.done } })
    } catch (err) {
      replace(s)
      toast({ title: 'Action impossible', description: err.message, tone: 'error' })
    }
  }

  const move = async (s, to) => {
    const next = await apiFetch(`/coach/sessions/${s.id}/`, { method: 'PATCH', body: to })
    replace(next)
    toast({ title: 'Séance déplacée', description: `${dayLabel(next.date, plan.today)} à ${sayTime(next.start)}`, tone: 'success' })
  }
  const drop = (s, to) => {
    if (to.date === s.date && to.start === s.start) return
    move(s, to).catch((err) => toast({ title: 'Déplacement impossible', description: err.message, tone: 'error' }))
  }

  const save = async (week) => {
    setEdited(await apiFetch('/coach/planning/', { method: 'POST', body: { week } }))
    toast({ title: 'Emploi du temps refait', tone: 'success' })
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-10">
      <motion.header {...rise(0)} className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pt-2">
        <div className="max-w-2xl">
          <h1 className="font-display text-[2rem] font-semibold leading-[1.08] text-ink sm:text-[2.6rem]">Ton emploi du temps</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Tes révisions de la semaine, placées selon tes notes, tes chapitres fragiles et tes évaluations.
          </p>
        </div>
        {plan && (
          <Button variant="secondary" icon={Clock} onClick={() => setSettings(true)}>
            Mes disponibilités
          </Button>
        )}
      </motion.header>

      {loading && !plan ? (
        <div className="space-y-5" aria-busy="true" aria-label="Chargement">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-[32rem] rounded-2xl" />
        </div>
      ) : error && !plan ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !plan ? null : plan.sessions.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Rien à planifier pour l’instant">
          Ton emploi du temps se remplira dès qu’un cours sera publié ou une évaluation programmée.
        </EmptyState>
      ) : (
        <>
          <motion.div {...rise(1)}>
            <NextSession plan={plan} onToggle={toggle} />
          </motion.div>
          {plan.missed_yesterday > 0 && (
            <p className="text-[13.5px] text-muted">
              {plural(plan.missed_yesterday, 'séance non faite', 'séances non faites')} hier. Pas de souci, la semaine a été recalculée.
            </p>
          )}
          <motion.div {...rise(2)} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
            {wide ? (
              <WeekGrid plan={plan} onOpen={(s) => setOpenId(s.id)} onMove={drop} />
            ) : (
              <DayAgenda plan={plan} onOpen={(s) => setOpenId(s.id)} onToggle={toggle} />
            )}
          </motion.div>
          {wide && <p className="-mt-3 text-[13px] text-subtle">Fais glisser une séance pour la déplacer, ou clique dessus pour l’ouvrir.</p>}
          <motion.div {...rise(3)} className="pt-3">
            <WeekBalance plan={plan} />
          </motion.div>
        </>
      )}

      {opened && <SessionDialog key={opened.id} session={opened} plan={plan} onClose={() => setOpenId(null)} onToggle={toggle} onMove={move} />}
      {settings && <AvailabilityDialog week={plan.preferences.week} onClose={() => setSettings(false)} onSave={save} />}
    </div>
  )
}

/** La prochaine séance à faire, et l'avancement réel de la semaine. */
function NextSession({ plan, onToggle }) {
  const next = plan.sessions.find((s) => !s.done)
  const total = plan.sessions.reduce((t, s) => t + s.minutes, 0)
  const done = plan.sessions.filter((s) => s.done).reduce((t, s) => t + s.minutes, 0)
  return (
    <section aria-label="Prochaine séance" className="flex flex-col gap-6 rounded-2xl bg-brand p-5 text-white shadow-pop sm:p-7 lg:flex-row lg:items-center lg:justify-between">
      {next ? (
        <div className="flex min-w-0 flex-1 flex-col gap-5 sm:flex-row sm:items-center">
          <p className="shrink-0 sm:w-36">
            <span className="block text-[2.6rem] font-medium leading-none tracking-tight tabular-nums text-sun">{next.start}</span>
            <span className="mt-1.5 block text-[13.5px] text-cream/70 first-letter:uppercase">{dayLabel(next.date, plan.today)}</span>
          </p>
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.35rem] font-semibold leading-tight tracking-tight">{sessionTitle(next)}</h2>
            <p className="mt-1 text-[14px] text-cream/75">
              {next.kind_label}, {next.subject.name}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              to={sessionLink(next)}
              className="h-11! bg-sun! px-5! text-[14px]! font-semibold! text-forest-900! hover:bg-[#f7e594]!"
            >
              {kindStyle[next.kind].cta} <ArrowRight className="size-4" />
            </Button>
            <button type="button" onClick={() => onToggle(next)} className="text-[13.5px] font-medium text-cream/75 transition hover:text-white">
              C’est fait
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h2 className="text-[1.35rem] font-semibold tracking-tight">Toutes tes séances sont faites</h2>
          <p className="mt-1 text-[14px] text-cream/75">Demain, l’emploi du temps ajoutera la suite.</p>
        </div>
      )}
      <div className="shrink-0 border-t border-cream/15 pt-5 lg:w-44 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
        <p className="text-[13.5px] text-cream/75">
          <span className="font-medium text-white">{formatMinutes(done)}</span> sur {formatMinutes(total)}
        </p>
        <div aria-hidden="true" className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-cream/18">
          <motion.div initial={false} animate={{ width: `${(done / total) * 100}%` }} transition={{ duration: 0.6, ease: easeOutExpo }} className="h-full rounded-full bg-sun" />
        </div>
      </div>
    </section>
  )
}
