import Field from './Field'
import { fieldClass } from './fieldStyles'

export default function TextAreaField({ label, error, hint, className, rows = 3, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(a11y) => <textarea {...a11y} {...props} rows={rows} className={`${fieldClass(error)} resize-y`} />}
    </Field>
  )
}
