import { classTheme } from '../../lib/classTheme'

/** Motifs décoratifs originaux, choisis selon la classe (cercles, pages, ondes). */
function Pattern({ variant }) {
  if (variant === 0) {
    return (
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <circle cx="330" cy="40" r="70" fill="white" opacity="0.1" />
        <circle cx="380" cy="130" r="48" fill="white" opacity="0.08" />
        <circle cx="300" cy="120" r="16" fill="#f2db7d" opacity="0.9" />
        <circle cx="250" cy="40" r="5" fill="white" opacity="0.5" />
        <circle cx="270" cy="60" r="3" fill="white" opacity="0.5" />
      </svg>
    )
  }
  if (variant === 1) {
    return (
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <g transform="translate(260 30) rotate(-8)">
          <rect width="90" height="110" rx="8" fill="white" opacity="0.14" />
          <rect x="16" y="20" width="58" height="6" rx="3" fill="white" opacity="0.5" />
          <rect x="16" y="36" width="44" height="6" rx="3" fill="white" opacity="0.35" />
          <rect x="16" y="52" width="52" height="6" rx="3" fill="white" opacity="0.35" />
        </g>
        <g transform="translate(320 50) rotate(10)">
          <rect width="80" height="100" rx="8" fill="white" opacity="0.1" />
        </g>
        <circle cx="240" cy="130" r="10" fill="#f2db7d" opacity="0.85" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M200 ${150 - i * 22} Q 280 ${100 - i * 22} 400 ${130 - i * 22}`} stroke="white" strokeWidth="10" fill="none" opacity={0.08 + i * 0.03} />
      ))}
      <circle cx="350" cy="36" r="12" fill="#f2db7d" opacity="0.9" />
    </svg>
  )
}

/** Bannière colorée d'une classe ; `children` = titre, sous-titre… */
export default function ClassBanner({ id, className = '', children }) {
  const theme = classTheme(id)
  return (
    <div className={`relative overflow-hidden text-white ${className}`} style={{ backgroundColor: theme.base }}>
      <Pattern variant={Number(id) % 3} />
      <div className="relative">{children}</div>
    </div>
  )
}
