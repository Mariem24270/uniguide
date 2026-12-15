import { CalendarCheck, ListChecks, MessagesSquare, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Card, CardTitle, EmptyState, ErrorState, PageHeader, PageSkeleton, StatCard, StatusBadge, TrendIcon } from '../../components/app/ui'
import { useApi } from '../../hooks/useApi'
import { formatNumber, formatShortDate } from '../../lib/format'

const BRAND = '#1c4a35'

export default function Progress() {
  const { data, error, loading, reload } = useApi('/coach/progress/')
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Progression" title="Ta progression">
        L’évolution de tes notes, de ton entraînement et de ta régularité : de quoi voir ce qui paie, et ce qui reste à
        travailler.
      </PageHeader>
      {loading ? <PageSkeleton /> : error ? <ErrorState error={error} onRetry={reload} /> : data ? <Content data={data} /> : null}
    </div>
  )
}

function Content({ data }) {
  const average = data.general_average ?? data.provisional_average
  const delta = average != null && data.month_ago_average != null ? average - data.month_ago_average : null
  return (
    <div className="space-y-4">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          index={0}
          icon={TrendingUp}
          label={data.data_sufficient ? 'Moyenne générale' : 'Moyenne provisoire'}
          value={average != null ? `${formatNumber(average)}/20` : '—'}
          hint={
            delta == null
              ? 'Pas encore de recul sur 30 jours'
              : `${delta >= 0 ? '+' : '−'}${formatNumber(Math.abs(delta))} pt depuis 30 jours`
          }
        />
        <StatCard index={1} icon={ListChecks} label="QCM réalisés" value={data.totals.quizzes} hint="Entraînement" to="/etudiant/qcm" />
        <StatCard index={2} icon={CalendarCheck} label="Séances de révision" value={data.totals.sessions_done} hint="Faites et cochées" to="/etudiant/planning" />
        <StatCard index={3} icon={MessagesSquare} label="Questions posées" value={data.totals.questions} hint="À l’assistant" to="/etudiant/assistant" />
      </ul>

      <Card>
        <CardTitle icon={TrendingUp}>Évolution de ta moyenne générale</CardTitle>
        {data.timeline.length < 2 ? (
          <EmptyState compact icon={TrendingUp} title="Pas encore assez de notes">
            La courbe apparaîtra dès ta deuxième note. En attendant, entraîne-toi avec les QCM.
          </EmptyState>
        ) : (
          <AverageChart points={data.timeline} />
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card>
          <CardTitle>Par matière</CardTitle>
          <ul className="-mx-2 divide-y divide-line">
            {data.subjects.map((s) => (
              <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-2 py-3 sm:grid-cols-[minmax(0,1fr)_7rem_6rem_auto]">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium text-ink">{s.name}</p>
                  <p className="text-[12px] text-muted">
                    Coef. {formatNumber(s.coefficient)}
                    {s.practice.count > 0 && ` · QCM : ${s.practice.average} % (${s.practice.count})`}
                  </p>
                </div>
                <Sparkline series={s.series} />
                <p className="tabular hidden items-center justify-end gap-1.5 text-[13.5px] text-ink sm:flex">
                  {s.average != null ? `${formatNumber(s.average)}/20` : '—'}
                  {s.trend && s.trend !== 'unknown' && <TrendIcon trend={s.trend} />}
                </p>
                <div className="hidden justify-end sm:flex">
                  <StatusBadge status={s.status} />
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle icon={CalendarCheck}>Ta régularité</CardTitle>
          <WeeklyBars weeks={data.weeks} />
          <p className="mt-3 text-[12.5px] text-muted">
            Séances de révision cochées chaque semaine. La régularité compte plus que les longues sessions de dernière minute.
          </p>
        </Card>
      </div>
    </div>
  )
}

/* Courbe de la moyenne générale : une seule série, repère à 10/20, info-bulle au survol, vue tableau. */
function AverageChart({ points }) {
  const [hover, setHover] = useState(null)
  const [table, setTable] = useState(false)
  const W = 720
  const H = 230
  const pad = { l: 30, r: 14, t: 12, b: 24 }
  const x = (i) => pad.l + (i / (points.length - 1)) * (W - pad.l - pad.r)
  const y = (v) => pad.t + (1 - v / 20) * (H - pad.t - pad.b)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.general).toFixed(1)}`).join(' ')
  const area = `${path} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
  const ticks = [0, 5, 10, 15, 20]
  const labelEvery = Math.ceil(points.length / 6)

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const rel = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((rel - pad.l) / (W - pad.l - pad.r)) * (points.length - 1))
    setHover(Math.max(0, Math.min(points.length - 1, i)))
  }
  const h = hover != null ? points[hover] : null

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setTable((t) => !t)} className="text-[12.5px] font-medium text-brand hover:underline">
          {table ? 'Voir la courbe' : 'Voir les données'}
        </button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-y-auto rounded-lg ring-1 ring-line">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-canvas text-left text-[12px] text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Date</th>
                <th className="px-3 py-2 font-medium">Évaluation</th>
                <th className="px-3 py-2 text-right font-medium">Note</th>
                <th className="px-3 py-2 text-right font-medium">Moyenne générale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {points.map((p, i) => (
                <tr key={i}>
                  <td className="px-3 py-2 text-muted">{formatShortDate(p.date)}</td>
                  <td className="px-3 py-2">{p.subject} · {p.title}</td>
                  <td className="tabular px-3 py-2 text-right">{formatNumber(p.value)}</td>
                  <td className="tabular px-3 py-2 text-right font-medium">{formatNumber(p.general)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full touch-none"
            role="img"
            aria-label={`Moyenne générale : de ${formatNumber(points[0].general)} à ${formatNumber(points.at(-1).general)} sur 20`}
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#e6e4dc" strokeWidth="1" strokeDasharray={t === 10 ? '4 4' : undefined} />
                <text x={pad.l - 8} y={y(t) + 3} textAnchor="end" fontSize="9" fill="#8f968f">
                  {t}
                </text>
              </g>
            ))}
            <text x={pad.l + 6} y={y(10) + 13} fontSize="9" fill="#8f968f">
              Moyenne 10/20
            </text>
            <path d={area} fill={BRAND} opacity="0.06" />
            <path d={path} fill="none" stroke={BRAND} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            {points.map((p, i) =>
              i % labelEvery === 0 || i === points.length - 1 ? (
                <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="9" fill="#8f968f">
                  {formatShortDate(p.date)}
                </text>
              ) : null,
            )}
            {h && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="#d6d3c8" strokeWidth="1" />
                <circle cx={x(hover)} cy={y(h.general)} r="5" fill={BRAND} stroke="#fff" strokeWidth="2" />
              </g>
            )}
            <circle cx={x(points.length - 1)} cy={y(points.at(-1).general)} r="4" fill={BRAND} stroke="#fff" strokeWidth="2" />
          </svg>
          {h && (
            <div
              className="pointer-events-none absolute top-2 z-10 w-56 -translate-x-1/2 rounded-lg bg-white px-3 py-2 text-[12.5px] shadow-pop ring-1 ring-line"
              style={{ left: `${(x(hover) / W) * 100}%` }}
            >
              <p className="text-muted">{formatShortDate(h.date)}</p>
              <p className="tabular font-medium text-ink">Moyenne : {formatNumber(h.general)}/20</p>
              <p className="truncate text-muted">
                {h.subject} · {h.title} : <span className="tabular text-ink">{formatNumber(h.value)}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Sparkline({ series }) {
  if (series.length < 2) {
    return <p className="text-[12px] text-subtle">{series.length ? '1 note' : 'Aucune note'}</p>
  }
  const W = 112
  const H = 28
  const x = (i) => 2 + (i / (series.length - 1)) * (W - 4)
  const y = (v) => 2 + (1 - v / 20) * (H - 4)
  const d = series.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-28" role="img" aria-label={`Notes : ${series.map((p) => formatNumber(p.value)).join(', ')}`}>
      <title>{series.map((p) => `${formatShortDate(p.date)} : ${formatNumber(p.value)}/20`).join('\n')}</title>
      <line x1="2" x2={W - 2} y1={y(10)} y2={y(10)} stroke="#e6e4dc" strokeDasharray="3 3" />
      <path d={d} fill="none" stroke={BRAND} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(series.length - 1)} cy={y(series.at(-1).value)} r="2.5" fill={BRAND} />
    </svg>
  )
}

function WeeklyBars({ weeks }) {
  const max = Math.max(4, ...weeks.map((w) => w.sessions))
  return (
    <ul className="flex h-40 items-end gap-3" aria-label="Séances faites par semaine">
      {weeks.map((w, i) => (
        <li key={w.start} className="flex flex-1 flex-col items-center gap-1.5" title={`${w.sessions} séance(s) · ${w.minutes} min · ${w.quizzes} QCM`}>
          <span className="tabular text-[12px] font-medium text-ink">{w.sessions}</span>
          <span
            className="w-full max-w-12 rounded-t bg-brand transition-all"
            style={{ height: `${Math.max(2, (w.sessions / max) * 100)}px`, opacity: i === weeks.length - 1 ? 1 : 0.55 }}
          />
          <span className="text-[11px] text-subtle">{i === weeks.length - 1 ? 'Cette sem.' : formatShortDate(w.start)}</span>
        </li>
      ))}
    </ul>
  )
}
