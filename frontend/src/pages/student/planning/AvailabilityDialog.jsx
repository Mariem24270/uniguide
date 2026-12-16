import { Clock } from 'lucide-react'
import { useState } from 'react'
import Button from '../../../components/app/AppButton'
import Dialog from '../../../components/app/Dialog'
import DialogFooter from '../../../components/app/DialogFooter'
import FormAlert from '../../../components/forms/FormAlert'
import { formatMinutes } from '../sessions'
import { sayTime, toTime } from './time'

const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
const STARTS = Array.from({ length: 34 }, (_, i) => toTime(6 * 60 + i * 30))
const DURATIONS = [45, 90, 135, 180]
const select =
  'h-9 rounded-lg bg-white px-2.5 text-[13.5px] text-ink outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-brand/40 disabled:opacity-40'

/** Quand l'étudiant peut réviser, jour par jour : l'emploi du temps se construit autour. */
export default function AvailabilityDialog({ week, onClose, onSave }) {
  const [days, setDays] = useState(week)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const total = days.reduce((t, d) => t + d.minutes, 0)
  const set = (i, patch) => setDays(days.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await onSave(days)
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
      icon={Clock}
      title="Quand peux-tu réviser ?"
      description="Tes séances se placent dans ces créneaux, avec 10 minutes de pause entre deux."
      size="sm:max-w-xl"
    >
      <form onSubmit={submit}>
        <FormAlert>{error}</FormAlert>
        <ul className="-my-2 divide-y divide-line">
          {days.map((d, i) => {
            const on = d.minutes > 0
            return (
              <li key={DAYS[i]} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                <label className="flex w-28 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => set(i, { minutes: on ? 0 : 90 })}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sage-600 ${on ? 'bg-brand' : 'bg-ink/15'}`}
                  >
                    <span className={`size-5 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-4' : ''}`} />
                  </span>
                  <span className={`text-[14px] ${on ? 'font-medium text-ink' : 'text-muted'}`}>{DAYS[i]}</span>
                </label>
                {on ? (
                  <span className="ml-auto flex items-center gap-2 text-[13.5px] text-muted">
                    <span className="hidden sm:inline">dès</span>
                    <select aria-label={`${DAYS[i]}, heure de début`} value={d.start} onChange={(e) => set(i, { start: e.target.value })} className={select}>
                      {STARTS.map((t) => (
                        <option key={t} value={t}>
                          {sayTime(t)}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`${DAYS[i]}, durée`}
                      value={d.minutes}
                      onChange={(e) => set(i, { minutes: Number(e.target.value) })}
                      className={select}
                    >
                      {DURATIONS.map((m) => (
                        <option key={m} value={m}>
                          {formatMinutes(m)}
                        </option>
                      ))}
                    </select>
                  </span>
                ) : (
                  <span className="ml-auto flex h-9 items-center text-[13.5px] text-subtle">Repos</span>
                )}
              </li>
            )
          })}
        </ul>
        <DialogFooter note={total ? `${formatMinutes(total)} de révision par semaine` : 'Garde au moins un jour.'}>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" loading={saving} disabled={!total}>
            Refaire mon emploi du temps
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
