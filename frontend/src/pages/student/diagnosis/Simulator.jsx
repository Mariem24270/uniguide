import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { formatNumber, formatShortDate } from '../../../lib/format'

const round = (n, step) => Math.round(n / step) * step

/** Moyennes avec les notes imaginées : même calcul que le diagnostic (poids, puis coefficients). */
function project(subjects, toCome, guesses) {
  const averages = {}
  let sum = 0
  let coefs = 0
  for (const s of subjects) {
    let total = (s.average ?? 0) * s.weight
    let weight = s.weight
    for (const a of toCome) {
      if (a.subject_id !== s.id || guesses[a.id] == null) continue
      total += (guesses[a.id] / a.max_score) * 20 * a.weight
      weight += a.weight
    }
    if (!weight) continue
    averages[s.id] = total / weight
    sum += averages[s.id] * s.coefficient
    coefs += s.coefficient
  }
  return { averages, general: coefs ? sum / coefs : null }
}

/** « Et si j'avais… » : l'effet réel des prochaines évaluations sur les moyennes. */
export default function Simulator({ report }) {
  const [guesses, setGuesses] = useState({})
  const { subjects } = report
  const toCome = report.to_come.slice(0, 5)
  const now = project(subjects, toCome, {})
  const next = project(subjects, toCome, guesses)
  const touched = Object.keys(guesses).length > 0
  const delta = next.general - now.general

  return (
    <section aria-labelledby="sim-title" className="grid grid-cols-1 rounded-2xl bg-white shadow-sm ring-1 ring-line lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="flex flex-col border-b border-line p-5 sm:p-7 lg:border-b-0 lg:border-r">
        <h2 id="sim-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Et si j’avais…
        </h2>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted">Imagine tes prochaines notes et regarde ta moyenne bouger.</p>
        <div className="mt-7" aria-live="polite">
          <p className="text-[13px] text-muted">{touched ? 'Ta moyenne deviendrait' : 'Ta moyenne actuelle'}</p>
          <p className="mt-1.5 flex items-baseline gap-1 text-ink">
            <span className="text-[3.2rem] font-medium leading-none tracking-tight tabular-nums">{formatNumber(next.general)}</span>
            <span className="text-[1.05rem] text-subtle">/20</span>
          </p>
          <p className={`mt-2.5 min-h-5 text-[13.5px] font-medium ${delta >= 0 ? 'text-sage-600' : 'text-danger'}`}>
            {touched && Math.abs(delta) >= 0.01 && `${delta > 0 ? '+' : '−'}${formatNumber(Math.abs(delta))} point${Math.abs(delta) >= 2 ? 's' : ''}`}
          </p>
        </div>
        {touched && (
          <button type="button" onClick={() => setGuesses({})} className="btn-ghost -ml-3 mt-auto self-start">
            <RotateCcw className="size-3.5" /> Recommencer
          </button>
        )}
      </div>

      <ul className="divide-y divide-line px-5 sm:px-7">
        {toCome.map((a) => {
          const s = subjects.find((x) => x.id === a.subject_id)
          const guess = guesses[a.id]
          const start = round(((s.average ?? 10) / 20) * a.max_score, 0.5)
          const value = guess ?? start
          return (
            <li key={a.id} className="py-5">
              <div className="flex items-start justify-between gap-5">
                <div className="min-w-0">
                  <p className="text-[14.5px] font-medium leading-snug text-ink">{a.title}</p>
                  <p className="text-[13px] text-muted">
                    {s.name}, {formatShortDate(a.date)}
                  </p>
                </div>
                <p className={`shrink-0 text-[1.35rem] font-medium leading-none tabular-nums ${guess == null ? 'text-subtle' : 'text-ink'}`}>
                  {formatNumber(value)}
                  <span className="text-[13px] text-subtle">/{formatNumber(a.max_score)}</span>
                </p>
              </div>
              <input
                type="range"
                min="0"
                max={a.max_score}
                step="0.5"
                value={value}
                aria-label={`Note imaginée : ${a.title}`}
                aria-valuetext={`${formatNumber(value)} sur ${formatNumber(a.max_score)}`}
                onChange={(e) => setGuesses({ ...guesses, [a.id]: Number(e.target.value) })}
                style={{ '--fill': `${(value / a.max_score) * 100}%` }}
                className={`count-range mt-4 w-full ${guess == null ? 'opacity-60' : ''}`}
              />
              <p className="mt-2.5 text-[13px] text-muted">
                {guess == null ? (
                  target(s, a)
                ) : (
                  <>
                    {s.name} : {s.average != null && `${formatNumber(Number(s.average.toFixed(1)))} → `}
                    <span className="font-medium text-ink">{formatNumber(Number(next.averages[s.id].toFixed(1)))}/20</span>
                  </>
                )}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Note à obtenir pour avoir 10 de moyenne dans la matière. */
function target(s, a) {
  if (!s.weight) return 'Ce sera ta première note dans cette matière.'
  const needed = ((10 * (s.weight + a.weight) - s.average * s.weight) / a.weight / 20) * a.max_score
  if (needed <= 0) return `Même avec 0, tu garderais la moyenne en ${s.name}.`
  if (needed > a.max_score) return `Cette évaluation seule ne suffit pas pour revenir à 10 en ${s.name}, mais elle t’en rapproche.`
  const goal = Math.ceil(needed * 2) / 2
  return `Il te faut ${formatNumber(goal)}/${formatNumber(a.max_score)} pour avoir 10 de moyenne en ${s.name}.`
}
