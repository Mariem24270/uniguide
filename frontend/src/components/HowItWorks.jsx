import { motion, useScroll, useSpring, useTransform } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import { useRef } from 'react'
import { steps } from '../data/content'
import { Book, Bulb, Diploma, Laptop } from './illustrations'
import Floating from './ui/Floating'
import Reveal from './ui/Reveal'
import SectionLabel from './ui/SectionLabel'

const illustrations = { book: Book, laptop: Laptop, bulb: Bulb, diploma: Diploma }

function Step({ step, index }) {
  const reversed = index % 2 === 1
  const Illustration = illustrations[step.illustration]
  const Icon = step.icon

  return (
    <li className="relative grid items-center gap-8 pl-16 md:grid-cols-2 md:gap-28 md:pl-0">
      {/* Repère sur la ligne */}
      <span
        aria-hidden="true"
        className="absolute left-6 top-3 size-5 -translate-x-1/2 rounded-full border-[3px] border-forest-900 bg-cream md:left-1/2 md:top-1/2 md:-translate-y-1/2"
      />

      <Reveal x={reversed ? 40 : -40} y={20} className={reversed ? 'md:order-2' : ''}>
        <div className={`md:max-w-md ${reversed ? '' : 'md:ml-auto md:text-right'}`}>
          <span
            aria-hidden="true"
            className="block font-poster text-6xl font-extrabold leading-none text-forest-900 text-outline sm:text-7xl"
          >
            {String(index + 1).padStart(2, '0')}
          </span>
          <p
            className={`mt-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-forest-600 ${reversed ? '' : 'md:justify-end'}`}
          >
            <Icon className="size-4" />
            Étape {index + 1} · {step.kicker}
          </p>
          <h3 className="mt-3 font-display text-2xl font-extrabold leading-[1.1] tracking-tight sm:text-3xl">
            {step.title}
          </h3>
          <p className="mt-4 leading-relaxed text-forest-900/70">{step.text}</p>
        </div>
      </Reveal>

      <div className={`flex ${reversed ? 'md:order-1 md:justify-end' : 'md:justify-start'}`}>
        <div className={`relative grid size-40 place-items-center rounded-[2.25rem] ring-[3px] ring-forest-900 sm:size-48 ${step.tone} ${reversed ? 'rotate-3' : '-rotate-3'}`}>
          <Floating inView delay={0.1} float={10} tilt={5} rotate={reversed ? -8 : 8} className="w-[68%]">
            <Illustration />
          </Floating>
        </div>
      </div>
    </li>
  )
}

export default function HowItWorks() {
  const timelineRef = useRef(null)
  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ['start 70%', 'end 60%'],
  })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 })
  const markerTop = useTransform(progress, (v) => `${v * 100}%`)

  return (
    <section
      id="comment-ca-marche"
      className="relative scroll-mt-10 overflow-hidden rounded-t-[2.5rem] bg-cream py-24 text-forest-900 sm:rounded-t-[4rem] sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="max-w-3xl">
          <Reveal>
            <SectionLabel tone="dark">Comment ça marche ?</SectionLabel>
            <h2 className="mt-6 font-poster text-[clamp(2.25rem,5.5vw,4.5rem)] font-extrabold uppercase leading-[0.86]">
              Ton parcours,
              <br />
              étape par{' '}
              <span className="font-serif font-normal normal-case italic text-forest-600">étape.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.15}>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-forest-900/70 sm:text-lg">
              De tes cours à tes résultats, UniGuide transforme tes données académiques en actions
              concrètes. Quatre étapes, un cycle qui recommence chaque semaine.
            </p>
          </Reveal>
        </header>

        <div ref={timelineRef} className="relative mt-20 sm:mt-28">
          {/* Ligne de fond, ligne de progression et repère mobile */}
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-6 w-[3px] -translate-x-1/2 rounded-full bg-forest-900/10 md:left-1/2"
          />
          <motion.div
            aria-hidden="true"
            style={{ scaleY: progress }}
            className="absolute inset-y-0 left-6 w-[3px] -translate-x-1/2 origin-top rounded-full bg-forest-900 md:left-1/2"
          />
          <motion.div
            aria-hidden="true"
            style={{ top: markerTop }}
            className="absolute left-6 z-10 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-sun text-forest-900 ring-[3px] ring-forest-900 md:left-1/2 md:size-14"
          >
            <GraduationCap className="size-6" />
          </motion.div>

          <ol className="space-y-24 md:space-y-32">
            {steps.map((step, i) => (
              <Step key={step.title} step={step} index={i} />
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
