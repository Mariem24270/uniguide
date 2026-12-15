import { Sparkle } from '../illustrations'
import FeatureVisual from './FeatureVisuals'

const tones = {
  sun: 'bg-sun',
  cream: 'bg-cream',
  mint: 'bg-mint',
  paper: 'bg-paper',
  coral: 'bg-coral',
}

/** Panneau clair contenant la maquette animée d'une fonctionnalité. */
export default function FeaturePanel({ feature, index }) {
  const Icon = feature.icon

  return (
    <div
      className={`relative flex min-h-[27rem] flex-col rounded-[2rem] p-5 text-forest-900 sm:p-7 lg:min-h-[34rem] lg:rounded-[2.5rem] lg:p-9 ${tones[feature.tone]}`}
    >
      <div className="mb-6 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-forest-900 text-sun">
          <Icon className="size-5" />
        </span>
        <div>
          <p className="text-[0.7rem] font-bold uppercase tracking-[0.18em] text-forest-900/55">
            Aperçu · {String(index + 1).padStart(2, '0')}
          </p>
          <p className="font-display text-lg font-bold leading-tight">{feature.tagline}</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col">
        <FeatureVisual type={feature.visual} />
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute -right-4 -top-5 w-12 lg:-right-6 lg:-top-7 lg:w-16">
        <Sparkle />
      </div>
    </div>
  )
}
