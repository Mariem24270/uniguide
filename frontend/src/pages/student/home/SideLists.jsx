import { ArrowUpRight, FileText } from 'lucide-react'
import { Link } from 'react-router'
import SubjectMark from '../../../components/app/SubjectMark'
import { formatDate, formatNumber, formatShortDate, plural } from '../../../lib/format'

function Panel({ title, to, link, children }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line sm:p-6">
      <header className="mb-2 flex items-center justify-between gap-4">
        <h2 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h2>
        {to && (
          <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
            {link} <ArrowUpRight className="size-3.5" />
          </Link>
        )}
      </header>
      {children}
    </section>
  )
}

/** Évaluations à venir, la plus proche d'abord. */
export function Deadlines({ exams }) {
  return (
    <Panel title="Évaluations à venir">
      {exams.length === 0 ? (
        <p className="py-2 text-[14px] text-muted">Aucune évaluation programmée.</p>
      ) : (
        <ul className="divide-y divide-line">
          {exams.map((e) => (
            <li key={e.id} className="flex items-center gap-4 py-3">
              <span className={`w-11 shrink-0 text-center ${e.days_left <= 7 ? 'text-danger' : 'text-ink'}`}>
                <span className="tabular block text-[1.5rem] font-medium leading-none">{e.days_left}</span>
                <span className="mt-1 block text-[11.5px] text-muted">{e.days_left > 1 ? 'jours' : 'jour'}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-medium leading-snug text-ink">{e.title}</span>
                <span className="mt-0.5 block truncate text-[13px] text-muted">
                  {formatDate(e.date)} · {e.subject}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** Dernières notes publiées. */
export function LatestGrades({ grades }) {
  return (
    <Panel title="Dernières notes" to="/etudiant/notes" link="Toutes">
      {grades.length === 0 ? (
        <p className="py-2 text-[14px] text-muted">Aucune note publiée pour l’instant.</p>
      ) : (
        <ul className="divide-y divide-line">
          {grades.slice(0, 4).map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2.5">
              <SubjectMark id={g.subject.id} name={g.subject.name} className="size-7 rounded-md text-[12px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium text-ink">{g.assessment.title}</span>
                <span className="block text-[12.5px] text-subtle">{formatShortDate(g.assessment.date)}</span>
              </span>
              <span className={`tabular shrink-0 text-[15px] font-medium ${g.on_20 < 10 ? 'text-danger' : 'text-ink'}`}>
                {formatNumber(g.score)}
                <span className="text-[12px] font-normal text-subtle">/{formatNumber(g.max_score)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

/** Cours publiés récemment : accès direct aux supports. */
export function LatestCourses({ courses }) {
  if (courses.length === 0) return null
  return (
    <section aria-labelledby="courses-title">
      <header className="flex items-center justify-between gap-4">
        <h2 id="courses-title" className="text-[17px] font-semibold tracking-tight text-ink">
          Reprendre un cours
        </h2>
        <Link to="/etudiant/classes" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
          Mes classes <ArrowUpRight className="size-3.5" />
        </Link>
      </header>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {courses.slice(0, 4).map((c) => (
          <li key={c.id}>
            <Link
              to={`/etudiant/cours/${c.id}`}
              className="flex h-full flex-col rounded-2xl bg-canvas p-5 ring-1 ring-line transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-pop"
            >
              <SubjectMark id={c.subject.id} name={c.subject.name} />
              <span className="mt-4 text-[14.5px] font-medium leading-snug text-ink">{c.title}</span>
              <span className="mt-1 text-[13px] text-muted">{c.subject.name}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-4 text-[12.5px] text-subtle">
                <FileText className="size-3.5" /> {plural(c.documents_count, 'support')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
