import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { features } from '../data/content'
import { useMediaQuery } from '../hooks/useMediaQuery'
import FeaturePanel from './features/FeaturePanel'
import { easeOutExpo } from '../lib/motion'
import Reveal from './ui/Reveal'
import SectionLabel from './ui/SectionLabel'

const AUTOPLAY_MS = 6500

/*
  Explorateur de fonctionnalités :
  - à gauche, une liste typographique (accordéon) ;
  - à droite (desktop), un panneau collant qui affiche la maquette de l'élément actif.
  Sur desktop, la sélection défile automatiquement tant que l'utilisateur n'a pas cliqué.
  Sur mobile, la maquette s'affiche directement sous l'élément ouvert.
*/
export default function Features() {
  const [active, setActive] = useState(0)
  const [autoplay, setAutoplay] = useState(true)
  const explorerRef = useRef(null)
  const inView = useInView(explorerRef, { amount: 0.45 })
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const reduceMotion = useReducedMotion()

  const cycling = autoplay && inView && isDesktop && !reduceMotion

  useEffect(() => {
    if (!cycling) return
    const timer = setTimeout(() => setActive((i) => (i + 1) % features.length), AUTOPLAY_MS)
    return () => clearTimeout(timer)
  }, [cycling, active])

  const select = (index) => {
    setAutoplay(false)
    setActive(index)
  }

  const current = features[active]

  return (
    <section id="fonctionnalites" className="relative scroll-mt-16 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="grid items-end gap-8 md:grid-cols-12">
          <Reveal className="md:col-span-8">
            <SectionLabel>Fonctionnalités</SectionLabel>
            <h2 className="mt-6 font-poster text-[clamp(2.25rem,5.5vw,4.5rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.01em]">
              Six outils.
              <br />
              <span className="font-serif font-normal normal-case italic text-sun">un seul</span>{' '}
              compagnon.
            </h2>
          </Reveal>
          <Reveal delay={0.15} className="md:col-span-4">
            <p className="text-base leading-relaxed text-cream/70 sm:text-lg">
              Tout ce dont tu as besoin pour comprendre, réviser et progresser — réuni dans un seul
              espace, connecté à tes vrais cours et à tes vrais résultats.
            </p>
          </Reveal>
        </header>

        <div ref={explorerRef} className="mt-16 grid gap-10 lg:mt-20 lg:grid-cols-12 lg:gap-14">
          <ul className="border-t border-cream/15 lg:col-span-6">
            {features.map((feature, i) => {
              const isActive = i === active
              return (
                <Reveal as="li" key={feature.id} delay={i * 0.05} y={24} className="relative border-b border-cream/15">
                  <button
                    type="button"
                    onClick={() => select(i)}
                    aria-expanded={isActive}
                    aria-controls={`fonctionnalite-${feature.id}`}
                    className="group flex w-full items-center gap-4 py-4 text-left sm:gap-6 sm:py-5"
                  >
                    <span
                      className={`w-7 font-display text-sm font-bold tabular-nums transition-colors ${isActive ? 'text-sun' : 'text-cream/35'}`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`flex-1 font-poster text-[clamp(1.5rem,3vw,2.25rem)] font-extrabold uppercase leading-[0.95] transition-all duration-500 ${
                        isActive ? 'translate-x-1 text-cream' : 'text-cream/40 group-hover:translate-x-1 group-hover:text-cream/75'
                      }`}
                    >
                      {feature.title}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`grid size-11 shrink-0 place-items-center rounded-full transition-all duration-500 ${
                        isActive
                          ? 'rotate-0 bg-sun text-forest-900'
                          : '-rotate-45 text-cream/50 ring-1 ring-inset ring-cream/20 group-hover:text-sun group-hover:ring-sun'
                      }`}
                    >
                      <ArrowRight className="size-5" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isActive && (
                      <motion.div
                        id={`fonctionnalite-${feature.id}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.5, ease: easeOutExpo }}
                        className="overflow-hidden"
                      >
                        <div className="pb-7 pl-11 sm:pl-13">
                          <p className="max-w-md leading-relaxed text-cream/70">{feature.description}</p>
                          <ul className="mt-4 flex flex-wrap gap-2">
                            {feature.tags.map((tag) => (
                              <li
                                key={tag}
                                className="rounded-full px-3 py-1 text-xs font-semibold text-cream/80 ring-1 ring-inset ring-cream/20"
                              >
                                {tag}
                              </li>
                            ))}
                          </ul>
                          <div className="mt-6 lg:hidden">
                            <FeaturePanel feature={feature} index={i} />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {isActive && cycling && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-sun"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: AUTOPLAY_MS / 1000, ease: 'linear' }}
                    />
                  )}
                </Reveal>
              )
            })}
          </ul>

          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-28">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0, y: 30, rotate: active % 2 ? 3 : -3 }}
                  animate={{ opacity: 1, y: 0, rotate: active % 2 ? 1.2 : -1.2 }}
                  exit={{ opacity: 0, y: -20, rotate: 0 }}
                  transition={{ duration: 0.5, ease: easeOutExpo }}
                >
                  <FeaturePanel feature={current} index={active} />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
