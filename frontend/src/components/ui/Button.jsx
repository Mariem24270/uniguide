import { ArrowUpRight, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'

const variants = {
  sun: {
    base: 'bg-sun text-forest-900 hover:shadow-[5px_5px_0_0_var(--color-cream)]',
    icon: 'bg-forest-900 text-sun',
  },
  outline: {
    base: 'text-cream ring-2 ring-inset ring-cream/25 hover:ring-sun hover:text-sun',
    icon: 'bg-cream/10 text-cream group-hover:bg-sun group-hover:text-forest-900',
  },
  dark: {
    base: 'bg-forest-900 text-cream hover:shadow-[5px_5px_0_0_var(--color-paper)]',
    icon: 'bg-sun text-forest-900',
  },
}

const sizes = {
  sm: { base: 'gap-2 py-1.5 pl-4 pr-1.5 text-sm', icon: 'size-7' },
  md: { base: 'gap-3 py-2 pl-6 pr-2 text-base', icon: 'size-9' },
  lg: { base: 'gap-4 py-2.5 pl-7 pr-2.5 text-lg', icon: 'size-11' },
}

/**
 * Bouton principal de UniGuide. Selon les props, il est rendu comme :
 * - <Link> (navigation interne) avec `to` ;
 * - <button> avec `type` (formulaires), qui accepte `loading` ;
 * - <a> avec `href` (ancres de la page d'accueil).
 */
export default function Button({
  href,
  to,
  type,
  loading = false,
  disabled = false,
  children,
  variant = 'sun',
  size = 'md',
  className = '',
  ...props
}) {
  const v = variants[variant]
  const s = sizes[size]
  const classes = `group inline-flex items-center justify-between rounded-full font-display font-bold tracking-tight transition-all duration-300 ease-out hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-60 ${v.base} ${s.base} ${className}`

  const content = (
    <>
      <span>{children}</span>
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-full transition-all duration-300 group-hover:rotate-45 ${v.icon} ${s.icon}`}
      >
        {loading ? (
          <LoaderCircle className="size-[55%] animate-spin" strokeWidth={2.5} />
        ) : (
          <ArrowUpRight className="size-[55%]" strokeWidth={2.5} />
        )}
      </span>
    </>
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    )
  }

  if (type) {
    return (
      <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
        {content}
      </button>
    )
  }

  return (
    <a href={href} className={classes} {...props}>
      {content}
    </a>
  )
}
