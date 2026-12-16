import { motion } from 'framer-motion'
import { useId } from 'react'

const spring = { type: 'spring', stiffness: 480, damping: 38 }

/** Choix exclusif dans un rail, avec un curseur qui glisse d'une option à l'autre. */
export default function Segmented({ legend, name, options, value, onChange }) {
  const id = useId()
  const current = options.find((o) => o.value === value)
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2.5 text-[13px] font-medium text-ink">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col rounded-xl bg-canvas p-1 ring-1 ring-inset ring-line">
        {options.map((o) => {
          const active = o.value === value
          return (
            <label
              key={o.value}
              className={`relative flex h-10 select-none items-center justify-center gap-2 rounded-lg px-2 text-[13px] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-sage-600 ${
                o.disabled
                  ? 'cursor-not-allowed text-subtle/70'
                  : active
                    ? 'cursor-pointer font-medium text-ink'
                    : 'cursor-pointer text-muted hover:text-ink'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={active}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {active && (
                <motion.span
                  layoutId={`seg-${id}`}
                  transition={spring}
                  className="absolute inset-0 rounded-lg bg-white shadow-sm ring-1 ring-line-strong"
                />
              )}
              {o.level && <Level value={o.level} active={active} />}
              <span className="relative whitespace-nowrap">{o.label}</span>
            </label>
          )
        })}
      </div>
      {current?.hint && <p className="mt-2 text-[12.5px] text-muted">{current.hint}</p>}
    </fieldset>
  )
}

/** Trois barres croissantes : le niveau se lit sans lire le mot. */
function Level({ value, active }) {
  return (
    <span aria-hidden="true" className="relative flex h-3 items-end gap-[2px]">
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          style={{ height: `${n * 33.3}%` }}
          className={`w-[3px] rounded-full transition-colors ${n <= value ? (active ? 'bg-brand' : 'bg-subtle') : 'bg-ink/12'}`}
        />
      ))}
    </span>
  )
}
