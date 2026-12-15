import { motion } from 'framer-motion'
import { ArrowLeft, CircleCheck } from 'lucide-react'
import { Link } from 'react-router'
import { easeOutExpo } from '../../lib/motion'
import { Book, Bulb, GradCap, Pencil, Sparkle } from '../illustrations'
import Floating from '../ui/Floating'

const studentBenefits = [
  'Un assistant IA qui s’appuie sur tes cours',
  'Un diagnostic clair de tes résultats',
  'Un planning de révision fait pour toi',
]

function BrandPanel({ title, highlight, benefits = studentBenefits }) {
  return (
    <aside className="relative hidden overflow-hidden bg-forest-900 p-12 text-cream lg:sticky lg:top-0 lg:flex lg:h-svh lg:flex-col xl:p-16">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_50%_at_40%_45%,rgb(45_106_76/0.45),transparent_75%)]" />

      <Floating className="absolute right-[10%] top-[12%] w-28" rotate={14}>
        <Book />
      </Floating>
      <Floating delay={0.2} className="absolute left-[8%] top-[52%] w-24" rotate={-30}>
        <Pencil />
      </Floating>
      <Floating delay={0.35} className="absolute bottom-[8%] right-[12%] w-28" rotate={-10}>
        <GradCap />
      </Floating>
      <Floating delay={0.5} className="absolute right-[34%] top-[44%] w-14" rotate={10}>
        <Bulb />
      </Floating>
      <Floating delay={0.6} className="absolute left-[44%] top-[16%] w-6">
        <Sparkle />
      </Floating>

      <Link to="/" className="relative font-display text-2xl font-extrabold tracking-tight">
        Uni<span className="text-sun">Guide</span>
      </Link>

      <div className="relative mt-auto [perspective:900px]">
        <motion.h2
          initial={{ opacity: 0, y: 40, rotateX: -50 }}
          animate={{ opacity: 1, y: 0, rotateX: 14 }}
          transition={{ duration: 1, ease: easeOutExpo }}
          className="origin-bottom-left -rotate-3 font-poster text-[clamp(2.6rem,4.2vw,4rem)] font-extrabold uppercase leading-[0.95] text-3d"
        >
          {title}
          <br />
          <span className="text-sun text-3d-sun">{highlight}</span>
        </motion.h2>
        <ul className="mt-12 space-y-3">
          {benefits.map((benefit, i) => (
            <motion.li
              key={benefit}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.4 + i * 0.1, duration: 0.7, ease: easeOutExpo }}
              className="flex items-center gap-3 text-cream/80"
            >
              <CircleCheck className="size-5 shrink-0 text-sun" />
              {benefit}
            </motion.li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

/**
 * Mise en page des pages Connexion / Inscription :
 * panneau de marque à gauche (desktop), formulaire sur fond crème à droite.
 */
export default function AuthLayout({ title, subtitle, brandTitle, brandHighlight, benefits, children, footer }) {
  return (
    <div className="grid min-h-svh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <BrandPanel title={brandTitle} highlight={brandHighlight} benefits={benefits} />

      <main className="flex flex-col bg-cream px-5 py-6 text-forest-900 sm:px-10">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full py-2 pr-3 text-sm font-bold text-forest-900/70 transition-colors hover:text-forest-900"
          >
            <ArrowLeft className="size-4" />
            Accueil
          </Link>
          <Link to="/" className="font-display text-xl font-extrabold tracking-tight lg:hidden">
            Uni<span className="text-forest-600">Guide</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: easeOutExpo }}
          className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10"
        >
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-[2.75rem] sm:leading-[1.05]">{title}</h1>
          {subtitle && <p className="mt-3 text-forest-900/65">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <p className="mt-8 text-center text-sm text-forest-900/65">{footer}</p>}
        </motion.div>
      </main>
    </div>
  )
}
