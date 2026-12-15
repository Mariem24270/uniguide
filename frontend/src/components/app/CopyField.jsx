import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

/** Lien à copier (invitation). */
export default function CopyField({ value, label = 'Lien' }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé) : l'utilisateur peut sélectionner le texte.
    }
  }
  return (
    <div>
      <p className="mb-1.5 text-sm font-bold">{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded-xl bg-cream px-4 py-3 font-mono text-xs ring-1 ring-line outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-forest-900 px-4 text-sm font-bold text-cream"
        >
          {copied ? <Check className="size-4 text-sun" /> : <Copy className="size-4" />}
          {copied ? 'Copié' : 'Copier'}
        </button>
      </div>
    </div>
  )
}
