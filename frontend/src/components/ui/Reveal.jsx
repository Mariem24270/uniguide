import { motion } from 'framer-motion'
import { easeOutExpo } from '../../lib/motion'

/**
 * Fait apparaître son contenu lorsqu'il entre dans l'écran (une seule fois).
 * `as` permet de choisir la balise rendue (div, li, p, h2…).
 */
export default function Reveal({
  as = 'div',
  children,
  className = '',
  delay = 0,
  y = 40,
  x = 0,
  amount = 0.3,
  ...props
}) {
  const Component = motion[as]

  return (
    <Component
      className={className}
      initial={{ opacity: 0, y, x }}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.9, ease: easeOutExpo, delay }}
      {...props}
    >
      {children}
    </Component>
  )
}
