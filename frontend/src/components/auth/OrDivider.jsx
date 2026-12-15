/** Séparateur « OU » entre Google et le formulaire classique. */
export default function OrDivider() {
  return (
    <div role="separator" aria-label="ou" className="flex items-center gap-4 text-xs font-bold uppercase tracking-[0.2em] text-forest-900/45">
      <span className="h-px flex-1 bg-forest-900/15" />
      ou
      <span className="h-px flex-1 bg-forest-900/15" />
    </div>
  )
}
