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
      <p className="mb-1.5 text-[13px] font-medium">{label}</p>
      <div className="flex gap-2">
        <input
          readOnly
          value={value}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded-lg bg-canvas px-3.5 py-2.5 font-mono text-xs ring-1 ring-line outline-none focus:ring-2 focus:ring-brand/30"
        />
        <button
          type="button"
          onClick={copy}
          className="btn-primary h-auto"
        >
          {copied ? <Check className="size-4 text-sun" /> : <Copy className="size-4" />}
          {copied ? 'Copié' : 'Copier'}
        </button>
      </div>
    </div>
  )
}
