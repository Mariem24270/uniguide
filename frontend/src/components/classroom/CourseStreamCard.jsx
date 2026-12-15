import { BookOpen } from 'lucide-react'
import { Link } from 'react-router'
import { classTheme } from '../../lib/classTheme'
import { formatDate, plural } from '../../lib/format'
import CommentThread from './CommentThread'

/** Cours publié, tel qu'il apparaît dans le flux de la classe. */
export default function CourseStreamCard({ item, classId, role, onChanged }) {
  const theme = classTheme(classId)
  const href = role === 'teacher' ? `/enseignant/cours/${item.id}` : `/etudiant/cours/${item.id}`
  return (
    <article className="rounded-xl bg-white ring-1 ring-line">
      <Link to={href} className="group flex items-center gap-4 rounded-t-2xl px-5 py-4 hover:bg-forest-900/3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ backgroundColor: theme.base }}>
          <BookOpen className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-semibold">{item.author?.name ?? 'L’enseignant'}</span> a publié un nouveau cours :{' '}
            <span className="font-semibold group-hover:underline">{item.title}</span>
          </p>
          <p className="text-xs text-muted">
            {formatDate(item.created_at)} · {plural(item.documents_count, 'document PDF', 'documents PDF')}
          </p>
        </div>
      </Link>
      <CommentThread classId={classId} target={{ course: item.id }} comments={item.comments} onChanged={onChanged} />
    </article>
  )
}
