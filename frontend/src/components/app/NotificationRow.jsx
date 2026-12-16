import { BookOpen, CalendarClock, ClipboardList, Info } from 'lucide-react'
import { formatRelative } from '../../lib/format'

const kinds = {
  course: { icon: BookOpen, tone: 'bg-sage text-brand', label: 'Cours' },
  grade: { icon: ClipboardList, tone: 'bg-honey text-honey-600', label: 'Note' },
  reminder: { icon: CalendarClock, tone: 'bg-rose text-danger', label: 'Rappel' },
  info: { icon: Info, tone: 'bg-canvas text-muted ring-1 ring-line', label: 'Information' },
}

/** Une notification : icône par type, titre, message, date relative et pastille « non lue ». */
export default function NotificationRow({ n, onOpen, compact = false }) {
  const { icon: Icon, tone, label } = kinds[n.kind] ?? kinds.info
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full items-start gap-3 text-left transition-colors hover:bg-canvas ${
        compact ? 'px-4 py-3' : 'rounded-xl px-4 py-3.5'
      } ${n.is_read ? '' : 'bg-sage/30'}`}
    >
      <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`} title={label}>
        <Icon className="size-4" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[13.5px] leading-snug ${n.is_read ? 'text-muted' : 'font-medium text-ink'}`}>
          {n.title}
        </span>
        {n.message && (
          <span className={`mt-0.5 block text-[13px] text-muted ${compact ? 'line-clamp-2' : ''}`}>{n.message}</span>
        )}
        <span className="mt-1 block text-[12px] text-subtle">{formatRelative(n.created_at)}</span>
      </span>
      {!n.is_read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" aria-label="Non lue" />}
    </button>
  )
}
