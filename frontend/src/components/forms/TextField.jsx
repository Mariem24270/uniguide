import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import Field from './Field'
import { fieldClass } from './fieldStyles'

export default function TextField({ label, error, hint, className, type = 'text', ...inputProps }) {
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(a11y) => (
        <div className="relative">
          <input
            {...a11y}
            {...inputProps}
            type={isPassword && visible ? 'text' : type}
            className={`${fieldClass(error)} ${isPassword ? 'pr-12' : ''}`}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute inset-y-0 right-1 my-auto grid size-8 place-items-center rounded-md text-forest-900/55 transition-colors hover:bg-forest-900/5 hover:text-forest-900"
            >
              {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
            </button>
          )}
        </div>
      )}
    </Field>
  )
}
