const tones = {
  light: 'text-sun ring-cream/15',
  dark: 'text-forest-900 ring-forest-900/20',
}

/** Petite étiquette affichée au-dessus des titres de section. */
export default function SectionLabel({ children, tone = 'light', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] ring-1 ring-inset ${tones[tone]} ${className}`}
    >
      <span aria-hidden="true">✦</span>
      {children}
    </span>
  )
}
