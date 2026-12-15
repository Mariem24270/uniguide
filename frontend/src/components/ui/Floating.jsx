import { motion, useScroll, useTransform } from 'framer-motion'

/**
 * Enveloppe une illustration décorative :
 * - apparition « pop » (au montage, ou à l'entrée dans l'écran si `inView`)
 * - flottement doux en boucle (translation + légère oscillation)
 * - parallaxe verticale au défilement (`parallax` = pixels parcourus sur 1000px de scroll)
 *
 * Le positionnement (absolute, top, left, largeur…) est passé via `className`.
 */
export default function Floating({
  children,
  className = '',
  delay = 0,
  duration = 6,
  float = 12,
  tilt = 4,
  rotate = 0,
  parallax = 0,
  inView = false,
}) {
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 1000], [0, -parallax])

  const target = { opacity: 1, scale: 1, rotate }
  const enter = inView
    ? { whileInView: target, viewport: { once: true, amount: 0.3 } }
    : { animate: target }

  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={parallax ? { y } : undefined}
      initial={{ opacity: 0, scale: 0.5, rotate: rotate - 25 }}
      transition={{ type: 'spring', stiffness: 140, damping: 13, delay }}
      {...enter}
    >
      <motion.div
        className="will-change-transform"
        animate={{ y: [0, -float, 0], rotate: [-tilt, tilt, -tilt] }}
        transition={{ duration, repeat: Infinity, ease: 'easeInOut', delay }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
