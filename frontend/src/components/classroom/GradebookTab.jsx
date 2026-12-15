import { ClipboardList, ScanSearch } from 'lucide-react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { formatNumber, formatShortDate } from '../../lib/format'
import Avatar from '../app/Avatar'
import { EmptyState, ErrorState, Skeleton, StatusBadge, TrendIcon } from '../app/ui'

const scoreColor = (score, max) => {
  const v = (score / max) * 20
  return v < 10 ? 'text-danger' : v < 12 ? 'text-[#9a7b12]' : 'text-forest-900'
}

function TeacherBook({ cls, data }) {
  if (data.students.length === 0) {
    return <EmptyState icon={ClipboardList} title="Aucun étudiant dans cette classe" />
  }
  const s = data.summary
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Étudiants', s.students],
          ['Moyenne de classe', formatNumber(s.class_average)],
          ['En difficulté', s.at_risk],
          ['À surveiller', s.watch],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white p-4 ring-1 ring-line">
            <dt className="text-xs font-semibold text-muted">{k}</dt>
            <dd className="mt-1 font-display text-2xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="overflow-x-auto rounded-xl ring-1 ring-line">
        <table className="w-full min-w-max border-collapse text-sm">
          <caption className="sr-only">Carnet de notes de {cls.name}</caption>
          <thead>
            <tr className="bg-forest-900/3">
              <th scope="col" className="sticky left-0 z-10 min-w-56 border-b border-r border-line bg-[#f7f8f7] px-4 py-3 text-left font-semibold">
                Étudiant
              </th>
              <th scope="col" className="border-b border-r border-line px-4 py-3 text-left font-semibold">Moyenne</th>
              {data.assessments.map((a) => (
                <th key={a.id} scope="col" className="w-32 border-b border-r border-line px-3 py-2 text-left align-bottom font-normal">
                  <span className="block text-xs text-subtle">{formatShortDate(a.date)}</span>
                  <Link to={`/enseignant/evaluations/${a.id}`} className="line-clamp-2 font-semibold text-forest-700 hover:underline">
                    {a.title}
                  </Link>
                  <span className="block text-xs text-subtle">sur {formatNumber(a.max_score)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.students.map((st) => (
              <tr key={st.id} className="hover:bg-forest-900/2">
                <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-white px-4 py-2.5 text-left font-normal">
                  <span className="flex items-center gap-3">
                    <Avatar user={{ id: st.id, first_name: st.first_name, last_name: st.last_name, email: st.email }} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{st.last_name} {st.first_name}</span>
                      <span className="block truncate text-xs text-subtle">{st.matricule || st.email}</span>
                    </span>
                  </span>
                </th>
                <td className="border-b border-r border-line px-4 py-2.5">
                  <span className="flex items-center gap-2">
                    <span className="font-display font-bold">{formatNumber(st.average)}</span>
                    <TrendIcon trend={st.trend} />
                    <StatusBadge status={st.status} />
                  </span>
                </td>
                {data.assessments.map((a) => {
                  const v = data.grades[`${st.id}:${a.id}`]
                  return (
                    <td key={a.id} className="border-b border-r border-line px-3 py-2.5">
                      {v == null ? (
                        <span className="text-forest-900/30">—</span>
                      ) : (
                        <span className={`font-semibold ${scoreColor(v, a.max_score)}`}>{formatNumber(v)}</span>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        Cliquez sur une évaluation pour saisir ou corriger les notes. Chaque modification est historisée.
      </p>
    </div>
  )
}

function StudentBook({ data }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-white p-5 ring-1 ring-line">
        <div className="flex-1">
          <p className="text-xs font-semibold text-muted">Ma moyenne dans cette matière</p>
          <p className="font-display text-3xl font-bold">
            {formatNumber(data.average)}
            <span className="text-base font-medium text-subtle">/20</span>
          </p>
        </div>
        {data.status && <StatusBadge status={data.status} />}
        <Link to="/etudiant/diagnostic" className="btn-outline">
          <ScanSearch className="size-4" /> Mon diagnostic
        </Link>
      </div>
      {data.assessments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aucune évaluation pour l’instant" />
      ) : (
        <ul className="divide-y divide-line rounded-xl bg-white ring-1 ring-line">
          {data.assessments.map((a) => {
            const v = data.grades[a.id]
            return (
              <li key={a.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.title}</p>
                  <p className="text-xs text-muted">{a.kind} · {formatShortDate(a.date)}</p>
                </div>
                {v == null ? (
                  <span className="text-sm text-subtle">Non notée</span>
                ) : (
                  <span className={`font-display text-lg font-bold ${scoreColor(v, a.max_score)}`}>
                    {formatNumber(v)}
                    <span className="text-xs font-medium text-subtle">/{formatNumber(a.max_score)}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-xs text-muted">Vous seul voyez vos notes.</p>
    </div>
  )
}

export default function GradebookTab({ cls }) {
  const { data, error, loading, reload } = useApi(`/classes/${cls.id}/gradebook/`)
  if (loading) return <Skeleton className="h-72" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return data.role === 'teacher' ? <TeacherBook cls={cls} data={data} /> : <StudentBook data={data} />
}
