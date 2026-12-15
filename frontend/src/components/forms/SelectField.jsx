import { ChevronDown } from 'lucide-react'
import Field from './Field'
import { fieldClass } from './fieldStyles'

export default function SelectField({ label, error, hint, className, placeholder, options, ...selectProps }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(a11y) => (
        <div className="relative">
          <select {...a11y} {...selectProps} className={`${fieldClass(error)} appearance-none pr-9`}>
            <option value="">{placeholder}</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 my-auto size-4 text-forest-900/55"
          />
        </div>
      )}
    </Field>
  )
}
