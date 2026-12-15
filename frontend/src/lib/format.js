const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' })
const dateYearFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const shortFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' })
const numberFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const relFmt = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' })

export const formatDate = (value, withYear = false) => (withYear ? dateYearFmt : dateFmt).format(new Date(value))
export const formatShortDate = (value) => shortFmt.format(new Date(value))
export const formatNumber = (value) => (value == null ? '—' : numberFmt.format(value))

/** « il y a 3 jours », « hier », « dans 5 jours »… */
export function formatRelative(value) {
  const diff = (new Date(value).getTime() - Date.now()) / 1000
  const units = [
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [unit, seconds] of units) {
    if (Math.abs(diff) >= seconds) return relFmt.format(Math.round(diff / seconds), unit)
  }
  return 'à l’instant'
}

export function formatSize(bytes) {
  if (!bytes) return ''
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} Ko` : `${(bytes / 1024 / 1024).toFixed(1)} Mo`
}

export const plural = (n, word, many = `${word}s`) => `${n} ${n > 1 ? many : word}`
