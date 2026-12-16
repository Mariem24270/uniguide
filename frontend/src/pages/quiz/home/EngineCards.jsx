import { AnimatePresence, motion } from 'framer-motion'
import { Check, Sparkles } from 'lucide-react'

const ease = { type: 'spring', stiffness: 260, damping: 24 }

/** L'IA lit une page du cours et en tire une question. */
function AiVisual({ active }) {
  return (
    <div aria-hidden="true" className="relative h-20 w-32 shrink-0">
      <div className="absolute left-0 top-1 w-16 space-y-1.5 rounded-md bg-white p-2.5 shadow-sm ring-1 ring-line">
        {[100, 80, 92, 60].map((w, i) => (
          <motion.span
            key={w}
            animate={{ backgroundColor: active && i === 1 ? '#f2db7d' : '#e6e4dc' }}
            transition={{ duration: 0.4 }}
            className="block h-1 rounded-full"
            style={{ width: `${w}%` }}
          />
        ))}
        <span className="block h-1 w-3/4 rounded-full bg-line" />
      </div>
      <motion.div
        animate={{ x: active ? 0 : -8, y: active ? 0 : 3, opacity: active ? 1 : 0.75 }}
        transition={ease}
        className="absolute bottom-0 right-0 w-[4.6rem] rounded-md bg-white p-2.5 shadow-pop ring-1 ring-line"
      >
        <span className="block h-1 w-full rounded-full bg-ink/45" />
        {[0, 1, 2].map((i) => (
          <span key={i} className="mt-1.5 flex items-center gap-1">
            <span className={`size-1.5 rounded-full transition-colors duration-500 ${active && i === 1 ? 'bg-sage-600' : 'bg-line-strong'}`} />
            <span className="h-1 flex-1 rounded-full bg-line" />
          </span>
        ))}
      </motion.div>
      <motion.span
        animate={{ scale: active ? 1 : 0.85 }}
        transition={ease}
        className="absolute left-[2.9rem] top-0 grid size-7 place-items-center rounded-full bg-brand text-sun ring-[3px] ring-white"
      >
        <Sparkles className="size-3.5" />
      </motion.span>
    </div>
  )
}

/** Un paquet de fiches déjà prêtes. */
function BankVisual({ active }) {
  return (
    <div aria-hidden="true" className="relative h-20 w-32 shrink-0">
      {[-1, 0, 1].map((n) => (
        <motion.div
          key={n}
          animate={{ rotate: active ? n * 9 : n * 3, x: active ? n * 17 : n * 5, y: active ? Math.abs(n) * 4 : 0 }}
          transition={ease}
          style={{ zIndex: n === 0 ? 1 : 0 }}
          className="absolute inset-x-0 top-2 mx-auto h-16 w-13 origin-bottom rounded-md bg-white p-2 shadow-sm ring-1 ring-line"
        >
          <span className={`block size-3 rounded-sm transition-colors ${n === 0 ? 'bg-sun' : 'bg-sage'}`} />
          <span className="mt-2 block h-1 rounded-full bg-line-strong" />
          <span className="mt-1.5 block h-1 w-2/3 rounded-full bg-line" />
          <span className="mt-1.5 block h-1 w-4/5 rounded-full bg-line" />
        </motion.div>
      ))}
    </div>
  )
}

/** Choix du moteur : deux façons réellement différentes d'obtenir un QCM. */
export default function EngineCards({ value, onChange, ai }) {
  const engines = [
    {
      value: 'ai',
      Visual: AiVisual,
      title: 'Intelligence artificielle',
      text: 'Lit les supports du cours et rédige des questions inédites, rattachées à un passage précis.',
      facts: ai.available ? ['Sur mesure', 'Quelques minutes'] : null,
      disabled: !ai.available,
    },
    {
      value: 'free',
      Visual: BankVisual,
      title: 'Sans IA',
      text: 'Crée des questions à partir du texte du cours, sans modèle d’IA.',
      facts: ['Instantané', 'Illimité'],
    },
  ]
  return (
    <fieldset>
      <legend className="sr-only">Moteur de génération</legend>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {engines.map(({ value: v, Visual, title, text, facts, disabled }) => {
          const active = value === v
          return (
            <label
              key={v}
              className={`group relative flex flex-col rounded-xl p-4 transition duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sage-600 ${
                disabled
                  ? 'cursor-not-allowed bg-canvas ring-1 ring-line'
                  : active
                    ? 'cursor-pointer bg-sage ring-2 ring-brand'
                    : 'cursor-pointer bg-white ring-1 ring-line hover:bg-canvas/60 hover:ring-line-strong'
              }`}
            >
              <input
                type="radio"
                name="engine"
                value={v}
                checked={active}
                disabled={disabled}
                onChange={() => onChange(v)}
                className="sr-only"
              />
              <span className="flex items-start justify-between">
                <span className={disabled ? 'opacity-50 grayscale' : ''}>
                  <Visual active={active} />
                </span>
                <span
                  className={`grid size-5 place-items-center rounded-full transition-colors ${
                    active ? 'bg-brand text-white' : 'bg-white ring-1 ring-inset ring-line-strong'
                  }`}
                >
                  <AnimatePresence>
                    {active && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={ease}>
                        <Check className="size-3" strokeWidth={3} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </span>
              <span className="mt-4 text-[15px] font-semibold tracking-tight text-ink">{title}</span>
              <span className="mt-1 text-[13px] leading-relaxed text-muted">{text}</span>
              {facts ? (
                <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[12.5px] font-medium text-sage-600">
                  {facts.map((f) => (
                    <span key={f} className="inline-flex items-center gap-1.5">
                      <span className="size-1 rounded-full bg-current" /> {f}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="mt-auto pt-3 text-[12.5px] font-medium text-[#8a6a0c]">Indisponible : {ai.reason}</span>
              )}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
