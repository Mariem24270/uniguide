import { classTheme } from '../../../lib/classTheme'
import { formatDate } from '../../../lib/format'
import { formatMinutes } from '../sessions'

/** Ce que la semaine prépare : les évaluations en vue et le temps donné à chaque matière. */
export default function WeekBalance({ plan }) {
  const subjects = new Map()
  for (const s of plan.sessions) {
    const row = subjects.get(s.subject.id) ?? { ...s.subject, minutes: 0 }
    row.minutes += s.minutes
    subjects.set(s.subject.id, row)
  }
  const rows = [...subjects.values()].sort((a, b) => b.minutes - a.minutes)
  const exams = plan.exams.slice(0, 4)

  return (
    <div className={`grid grid-cols-1 gap-x-12 gap-y-9 ${exams.length ? 'lg:grid-cols-2' : ''}`}>
      {exams.length > 0 && (
        <section aria-labelledby="exams-title">
          <h2 id="exams-title" className="text-[17px] font-semibold tracking-tight text-ink">
            Évaluations en vue
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {exams.map((e) => (
              <li key={e.id} className="flex items-center gap-4 py-3.5">
                <p className={`w-20 shrink-0 ${e.days_left <= 3 ? 'text-danger' : 'text-brand'}`}>
                  {e.days_left === 0 ? (
                    <span className="text-[13px] font-medium leading-tight">Aujourd’hui</span>
                  ) : (
                    <>
                      <span className="block text-[1.7rem] font-medium leading-none tabular-nums">{e.days_left}</span>
                      <span className="text-[12px]">{e.days_left > 1 ? 'jours' : 'jour'}</span>
                    </>
                  )}
                </p>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14.5px] font-medium text-ink">{e.title}</p>
                  <p className="text-[13px] text-muted">
                    {e.subject.name}, {formatDate(e.date)}
                  </p>
                </div>
                <p className="w-28 shrink-0 text-right text-[13px] leading-snug text-muted">
                  {e.minutes > 0 ? (
                    <>
                      <span className="block font-medium text-ink">{formatMinutes(e.minutes)}</span>
                      de révision prévue
                    </>
                  ) : (
                    'Rien de prévu avant'
                  )}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="balance-title">
        <h2 id="balance-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Où va ton temps
        </h2>
        <ul className="mt-4 space-y-3.5">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="flex justify-between gap-4 text-[13.5px]">
                <span className="truncate text-ink">{r.name}</span>
                <span className="shrink-0 tabular-nums text-muted">{formatMinutes(r.minutes)}</span>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-ink/6">
                <div className="h-full rounded-full" style={{ width: `${(r.minutes / rows[0].minutes) * 100}%`, backgroundColor: classTheme(r.id).base }} />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[13px] leading-relaxed text-muted">
          Une matière reçoit plus de temps si son coefficient est élevé, si un chapitre est fragile ou si une évaluation approche.
        </p>
      </section>
    </div>
  )
}
