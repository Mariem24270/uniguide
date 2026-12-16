import { ArrowRight, CalendarClock, Check, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import Button from '../../../components/app/AppButton'
import Dialog from '../../../components/app/Dialog'
import DialogFooter from '../../../components/app/DialogFooter'
import FormAlert from '../../../components/forms/FormAlert'
import { addDays, fromIso } from '../../../lib/calendar'
import { kindStyle, sessionLink } from '../sessions'
import { dayLabel, sayTime, sessionTitle, toMinutes, toTime } from './time'

const short = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' })
const TIMES = Array.from({ length: (24 - 6) * 4 - 2 }, (_, i) => toTime(6 * 60 + i * 15))

/** Fiche d'une séance : pourquoi elle est là, la commencer, la déplacer ou la cocher. */
export default function SessionDialog({ session: s, plan, onClose, onToggle, onMove }) {
  const [moving, setMoving] = useState(false)
  const [date, setDate] = useState(s.date)
  const [start, setStart] = useState(s.start)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const kind = kindStyle[s.kind]
  const days = Array.from({ length: 7 }, (_, i) => addDays(plan.today, i))
  const times = TIMES.includes(s.start) ? TIMES : [...TIMES, s.start].sort()
  const busy = (time) =>
    plan.sessions.some(
      (o) => o.id !== s.id && o.date === date && toMinutes(time) < toMinutes(o.end) && toMinutes(o.start) < toMinutes(time) + s.minutes,
    )

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onMove(s, { date, start })
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      icon={moving ? CalendarClock : kind.icon}
      title={sessionTitle(s)}
      description={`${s.subject.name}, ${dayLabel(s.date, plan.today)} de ${sayTime(s.start)} à ${sayTime(s.end)}`}
      size="sm:max-w-md"
    >
      {moving ? (
        <form onSubmit={submit} className="space-y-5">
          <FormAlert>{error}</FormAlert>
          <fieldset>
            <legend className="mb-2.5 text-[13px] font-medium text-ink">Quel jour ?</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={d === date}
                  aria-label={dayLabel(d, plan.today)}
                  onClick={() => setDate(d)}
                  className={`rounded-xl py-2 text-center transition-colors ${d === date ? 'bg-brand text-white' : 'bg-canvas text-ink hover:bg-sage'}`}
                >
                  <span className={`block text-[12px] ${d === date ? 'text-cream/75' : 'text-muted'}`}>{short.format(fromIso(d)).slice(0, 3)}</span>
                  <span className="block text-[16px] font-medium tabular-nums">{fromIso(d).getDate()}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink">À quelle heure ?</span>
            <select
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="h-10 w-full rounded-lg bg-white px-3 text-[14px] text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-brand/40"
            >
              {times.map((t) => (
                <option key={t} value={t} disabled={busy(t)}>
                  {sayTime(t)}
                  {busy(t) ? ' (déjà pris)' : ''}
                </option>
              ))}
            </select>
          </label>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setMoving(false)}>
              Retour
            </Button>
            <Button type="submit" loading={saving} disabled={busy(start) || (date === s.date && start === s.start)}>
              Déplacer la séance
            </Button>
          </DialogFooter>
        </form>
      ) : (
        <>
          <dl className="space-y-4 text-[14px] leading-relaxed">
            <div>
              <dt className="text-[13px] text-muted">À faire</dt>
              <dd className="mt-0.5 text-ink">{kind.plan}.</dd>
            </div>
            {s.reason && (
              <div>
                <dt className="text-[13px] text-muted">Pourquoi cette séance</dt>
                <dd className="mt-0.5 text-ink">{s.reason}.</dd>
              </div>
            )}
          </dl>
          {!s.done && (
            <Button to={sessionLink(s)} className="mt-6 h-11 w-full text-[14.5px]">
              {kind.cta} <ArrowRight className="size-4" />
            </Button>
          )}
          <DialogFooter>
            {!s.done && (
              <Button variant="secondary" icon={CalendarClock} onClick={() => setMoving(true)}>
                Déplacer
              </Button>
            )}
            <Button
              variant="secondary"
              icon={s.done ? RotateCcw : Check}
              onClick={() => {
                onToggle(s)
                onClose()
              }}
            >
              {s.done ? 'Remettre à faire' : 'C’est fait'}
            </Button>
          </DialogFooter>
        </>
      )}
    </Dialog>
  )
}
