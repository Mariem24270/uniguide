import { Megaphone } from 'lucide-react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { classLink } from '../../lib/classTheme'
import { formatDate } from '../../lib/format'
import { ErrorState, Skeleton } from '../app/ui'
import Composer from './Composer'
import CourseStreamCard from './CourseStreamCard'
import PostCard from './PostCard'

function Upcoming({ cls }) {
  return (
    <aside className="rounded-xl bg-white p-4 ring-1 ring-line">
      <h2 className="text-sm font-semibold">À venir</h2>
      {cls.upcoming.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Aucune évaluation dans les 30 prochains jours.</p>
      ) : (
        <ul className="mt-2 space-y-2.5">
          {cls.upcoming.map((a) => (
            <li key={a.id} className="text-sm">
              <p className="text-xs text-muted">{formatDate(a.date)}</p>
              <p className="font-medium leading-snug">{a.title}</p>
            </li>
          ))}
        </ul>
      )}
      <Link to={classLink(cls.role, cls.id, 'travaux')} className="mt-3 inline-block text-sm font-semibold text-forest-700 hover:underline">
        Tout afficher
      </Link>
    </aside>
  )
}

export default function StreamTab({ cls }) {
  const { data, error, loading, reload } = useApi(`/classes/${cls.id}/stream/`)
  const teacher = cls.role === 'teacher'

  return (
    <div className="grid gap-5 md:grid-cols-[12.5rem_minmax(0,1fr)]">
      <div className="hidden md:block">
        <Upcoming cls={cls} />
      </div>
      <div className="space-y-4">
        {teacher && <Composer classId={cls.id} onPosted={reload} />}
        {loading ? (
          <>
            <Skeleton className="h-32" />
            <Skeleton className="h-24" />
          </>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl px-6 py-10 text-center ring-1 ring-line">
            <span className="grid size-16 place-items-center rounded-full bg-mint/40 text-forest-700">
              <Megaphone className="size-7" />
            </span>
            <p className="mt-4 font-display text-lg font-bold">C’est ici que vous communiquez avec la classe</p>
            <p className="mt-1 max-w-md text-sm text-muted">
              {teacher
                ? 'Publiez une annonce ou un cours : il apparaîtra ici et vos étudiants seront notifiés.'
                : 'Les annonces et les cours publiés par votre enseignant apparaîtront ici. Vous pourrez les commenter.'}
            </p>
          </div>
        ) : (
          data.items.map((item) =>
            item.type === 'post' ? (
              <PostCard key={`p${item.id}`} post={item} classId={cls.id} onChanged={reload} />
            ) : (
              <CourseStreamCard key={`c${item.id}`} item={item} classId={cls.id} role={cls.role} onChanged={reload} />
            ),
          )
        )}
      </div>
    </div>
  )
}
