import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'

const variants = {
  primary: 'btn-primary',
  dark: 'btn-primary',
  sun: 'btn-primary',
  secondary: 'btn-secondary',
  outline: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
}

/**
 * Bouton des espaces connectés. Même interface que ui/Button (variant, size, loading, to)
 * pour remplacer celui-ci sans toucher à la logique des pages.
 */
export default function AppButton({ to, href, type = 'button', variant = 'primary', size = 'md', loading = false, disabled, icon: Icon, className = '', children, ...props }) {
  const classes = `${variants[variant] ?? variants.primary} ${size === 'sm' ? 'btn-sm' : ''} ${className}`
  const content = (
    <>
      {loading ? <LoaderCircle className="size-4 animate-spin" /> : Icon ? <Icon className="size-4" /> : null}
      {children}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {content}
      </a>
    )
  }
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
      {content}
    </button>
  )
}
