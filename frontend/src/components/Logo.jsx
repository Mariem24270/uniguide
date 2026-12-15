/** Nom de la marque, sans pictogramme. */
export default function Logo({ className = '', onClick }) {
  return (
    <a
      href="#accueil"
      onClick={onClick}
      aria-label="UniGuide — retour à l’accueil"
      className={`font-display text-2xl font-extrabold tracking-tight transition-opacity hover:opacity-80 ${className}`}
    >
      Uni<span className="text-sun">Guide</span>
    </a>
  )
}
