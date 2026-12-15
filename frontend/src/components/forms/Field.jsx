import { useId } from 'react'

/** Libellé + champ + message d'erreur, avec les attributs d'accessibilité. */
export default function Field({ label, error, hint, children, className = '' }) {
  const id = useId()
  const messageId = `${id}-message`
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-forest-900">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error) || undefined, 'aria-describedby': error || hint ? messageId : undefined })}
      {(error || hint) && (
        <p id={messageId} className={`mt-1.5 text-[12.5px] ${error ? 'font-medium text-danger' : 'text-forest-900/55'}`}>
          {error || hint}
        </p>
      )}
    </div>
  )
}
