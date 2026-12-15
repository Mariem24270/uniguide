import { motion } from 'framer-motion'
import { AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { easeOutExpo } from '../../lib/motion'
import { statusStyles, trendLabels } from './status'

/** En-tête de page : petit surtitre, titre précis, description, actions alignées à droite. */
export function PageHeader({ eyebrow, title, children, actions }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: easeOutExpo }}
      className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4"
    >
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="text-[12px] font-medium text-subtle">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[1.65rem] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
        {children && <div className="mt-1.5 text-[14px] leading-relaxed text-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </motion.header>
  )
}

/** Surface blanche à filet fin. `bg-…` et `ring-…` de l'appelant ont priorité. */
export function Card({ as: Tag = 'section', className = '', children, ...props }) {
  const bg = /(^|\s)bg-/.test(className) ? '' : 'bg-white'
  const ring = /(^|\s)ring-0/.test(className) ? '' : /(^|\s)ring-(?!1(\s|$)|2(\s|$))/.test(className) ? 'ring-1' : 'ring-1 ring-line'
  return (
    <Tag className={`rounded-xl p-5 shadow-xs ${bg} ${ring} ${className}`} {...props}>
      {children}
    </Tag>
  )
}

export function CardTitle({ icon: Icon, children, action }) {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      {Icon && (
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sage text-sage-600">
          <Icon className="size-4" strokeWidth={1.9} />
        </span>
      )}
      <h2 className="text-[14px] font-semibold tracking-tight text-ink">{children}</h2>
      {action && <div className="ml-auto">{action}</div>}
    </div>
  )
}

/** Indicateur chiffré : libellé, valeur en chiffres tabulaires, détail facultatif. */
export function StatCard({ label, value, hint, icon: Icon, to, tone = 'default', index = 0 }) {
  const accent = { default: 'text-ink', warn: 'text-[#8a6a0c]', danger: 'text-danger', good: 'text-sage-600' }[tone]
  const body = (
    <>
      <div className="flex items-center justify-between text-[12.5px] font-medium text-muted">
        <span className="inline-flex items-center gap-1.5">
          {Icon && <Icon className="size-3.5" strokeWidth={2} />}
          {label}
        </span>
        {to && <ArrowUpRight className="size-3.5 text-subtle transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink" />}
      </div>
      <p className={`tabular mt-3 text-[1.75rem] font-medium leading-none ${accent}`}>{value}</p>
      {hint && <p className="mt-2 truncate text-[12px] text-subtle">{hint}</p>}
    </>
  )
  const cls = 'group block h-full rounded-xl bg-white p-4 shadow-xs ring-1 ring-line transition-shadow'
  return (
    <motion.li
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.4, ease: easeOutExpo }}
      className="list-none"
    >
      {to ? (
        <Link to={to} className={`${cls} hover:shadow-sm hover:ring-line-strong`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </motion.li>
  )
}

/** Pastille d'information neutre ou teintée. */
export function Badge({ tone = 'neutral', className = '', children }) {
  const tones = {
    neutral: 'bg-ink/5 text-muted ring-ink/5',
    brand: 'bg-sage text-sage-600 ring-sage-600/15',
    warn: 'bg-honey/70 text-[#6f5408] ring-honey-600/20',
    danger: 'bg-rose text-danger ring-danger/15',
  }
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}

export function StatusBadge({ status, className = '' }) {
  const s = statusStyles[status] ?? statusStyles.no_data
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium ring-1 ring-inset ${s.badge} ${className}`}>
      <span className={`size-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  )
}

export function TrendIcon({ trend, className = 'size-4' }) {
  if (!trend) return null
  const Icon = { up: ArrowUpRight, down: ArrowDownRight, stable: ArrowRight }[trend]
  const color = { up: 'text-sage-600', down: 'text-danger', stable: 'text-subtle' }[trend]
  return (
    <span title={trendLabels[trend]} className={`inline-flex ${color}`}>
      <Icon className={className} aria-hidden="true" />
      <span className="sr-only">{trendLabels[trend]}</span>
    </span>
  )
}

/** Barre horizontale sur 20, colorée selon le statut. */
export function ScoreBar({ value, status }) {
  const pct = value == null ? 0 : Math.min(100, (value / 20) * 100)
  return (
    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-ink/6">
      <motion.div
        className={`h-full rounded-full ${statusStyles[status]?.bar ?? 'bg-forest-900/20'}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.8, ease: easeOutExpo }}
      />
      {/* repère de la moyenne (10/20) */}
      <span className="absolute inset-y-0 left-1/2 w-px bg-ink/25" aria-hidden="true" />
    </div>
  )
}

/** État vide : composition d'icône sur grille pointillée, texte bref, action. */
export function EmptyState({ icon: Icon, title, children, action, compact = false }) {
  return (
    <div
      className={`relative flex flex-col items-center overflow-hidden rounded-xl bg-white text-center ring-1 ring-line ${compact ? 'px-6 py-8' : 'px-6 py-14'}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(rgba(19,32,26,0.09)_1px,transparent_1px)] [background-size:14px_14px] [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]"
      />
      {Icon && (
        <span className="relative grid size-12 place-items-center rounded-xl bg-white text-sage-600 shadow-sm ring-1 ring-line">
          <Icon className="size-5" strokeWidth={1.8} />
          <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-sun ring-2 ring-white" />
        </span>
      )}
      <p className="relative mt-4 text-[15px] font-semibold tracking-tight text-ink">{title}</p>
      {children && <div className="relative mt-1.5 max-w-md text-[13.5px] leading-relaxed text-muted">{children}</div>}
      {action && <div className="relative mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl bg-rose p-4 ring-1 ring-danger/20">
      <AlertTriangle className="size-4.5 shrink-0 text-danger" />
      <p className="flex-1 text-[13px] font-medium text-danger">{error?.message ?? 'Une erreur est survenue.'}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary btn-sm">
          <RotateCcw className="size-3.5" /> Réessayer
        </button>
      )}
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`shimmer rounded-xl ${className}`} aria-hidden="true" />
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Chargement">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-7 w-72 rounded-md" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}
