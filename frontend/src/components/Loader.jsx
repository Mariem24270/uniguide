import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { useEffect } from 'react'

const MIN_DURATION = 1400 // ms : le temps de lire le nom
const MAX_WAIT = 4500 // ms : on n'attend jamais plus longtemps (réseau lent)

const waitFor = (promise, ms) => Promise.race([promise, new Promise((r) => setTimeout(r, ms))])

/**
 * Écran d'ouverture : seul le nom « UniGuide » est affiché.
 * Le nom se remplit de couleur au rythme du chargement (polices + page),
 * puis l'écran se lève comme un rideau.
 */
export default function Loader({ onComplete }) {
  const progress = useMotionValue(0)
  const percent = useTransform(progress, (v) => `${Math.round(v)}`)
  const fill = useTransform(progress, (v) => `inset(0 ${100 - v}% 0 0)`)
  const bar = useTransform(progress, (v) => v / 100)

  useEffect(() => {
    let cancelled = false
    const pageLoaded = new Promise((resolve) => {
      if (document.readyState === 'complete') resolve()
      else window.addEventListener('load', resolve, { once: true })
    })
    const ready = Promise.all([
      waitFor(Promise.all([pageLoaded, document.fonts?.ready]), MAX_WAIT),
      new Promise((r) => setTimeout(r, MIN_DURATION)),
    ])

    // Progression rapide puis ralentie, en attendant que tout soit prêt.
    const ramp = animate(progress, 88, { duration: MIN_DURATION / 1000, ease: [0.3, 0.7, 0.4, 1] })

    ready.then(() => {
      if (cancelled) return
      ramp.stop()
      animate(progress, 100, {
        duration: 0.45,
        ease: 'easeInOut',
        onComplete: () => !cancelled && setTimeout(onComplete, 250),
      })
    })

    return () => {
      cancelled = true
      ramp.stop()
    }
  }, [progress, onComplete])

  return (
    <motion.div
      role="status"
      aria-label="Chargement de UniGuide"
      className="fixed inset-0 z-[90] flex flex-col bg-forest-900"
      exit={{ clipPath: 'inset(0 0 100% 0)' }}
      transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
    >
      <div className="flex flex-1 items-center justify-center overflow-hidden px-6">
        <motion.div
          className="relative font-poster text-[clamp(3.25rem,13vw,9rem)] font-extrabold leading-none tracking-tight"
          initial={{ y: '110%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '-40%', opacity: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Contour vide… */}
          <span className="text-cream/30 text-outline">UniGuide</span>
          {/* …qui se remplit avec la progression */}
          <motion.span aria-hidden="true" className="absolute inset-0" style={{ clipPath: fill }}>
            Uni<span className="text-sun">Guide</span>
          </motion.span>
        </motion.div>
      </div>

      <div className="flex items-center gap-5 px-6 pb-8 sm:px-10 sm:pb-10">
        <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-cream/10">
          <motion.div className="h-full origin-left bg-sun" style={{ scaleX: bar }} />
        </div>
        <p className="w-14 text-right font-display text-sm font-bold tabular-nums text-cream/60">
          <motion.span>{percent}</motion.span>%
        </p>
      </div>
    </motion.div>
  )
}
