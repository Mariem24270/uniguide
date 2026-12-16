import { Minus, Plus } from 'lucide-react'
import { useId } from 'react'

const THUMB = 22

/** Nombre de questions : curseur, repères cliquables et réglage fin à l'unité. */
export default function CountSlider({ value, onChange, min, max, marks }) {
  const id = useId()
  const ratio = (n) => (n - min) / (max - min)
  const at = (n) => `calc(${THUMB / 2}px + ${ratio(n)} * (100% - ${THUMB}px))`
  const step = (delta) => onChange(Math.min(max, Math.max(min, value + delta)))
  const stepper = 'grid size-8 place-items-center rounded-lg text-muted ring-1 ring-line transition hover:bg-canvas hover:text-ink active:scale-95 disabled:opacity-35'

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-[13px] font-medium text-ink">
          Nombre de questions
        </label>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Une question de moins" disabled={value <= min} onClick={() => step(-1)} className={stepper}>
            <Minus className="size-3.5" />
          </button>
          <output htmlFor={id} className="tabular w-10 text-center text-[1.5rem] font-medium leading-none text-ink">
            {value}
          </output>
          <button type="button" aria-label="Une question de plus" disabled={value >= max} onClick={() => step(1)} className={stepper}>
            <Plus className="size-3.5" />
          </button>
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': at(value) }}
        className="count-range mt-3"
      />
      <div className="relative mt-1.5 h-6">
        {marks.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${n} questions`}
            style={{ left: at(n) }}
            className={`tabular absolute -translate-x-1/2 rounded-md px-2 py-0.5 text-[12px] transition-colors ${
              n === value ? 'bg-sage font-medium text-brand' : 'text-subtle hover:bg-ink/5 hover:text-ink'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}
