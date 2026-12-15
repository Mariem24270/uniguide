import { motion } from 'framer-motion'
import { GradCap, Notebook, Pencil, Sparkle } from './illustrations'
import { palette } from './illustrations/palette'
import Button from './ui/Button'
import Floating from './ui/Floating'
import { easeOutExpo } from '../lib/motion'
import Reveal from './ui/Reveal'

const headline = ['Chaque', 'réussite', 'commence', 'par', 'une', 'décision.']

/** Badge circulaire au texte tournant. */
function SpinningBadge({ className = '' }) {
  return (
    <div aria-hidden="true" className={`grid place-items-center ${className}`}>
      <svg viewBox="0 0 200 200" className="absolute inset-0 animate-spin-slow motion-reduce:animate-none">
        <defs>
          <path id="badge-circle" d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0" />
        </defs>
        <circle cx="100" cy="100" r="98" fill={palette.sun} />
        <text fill={palette.ink} fontSize="15" fontWeight="800" fontFamily="var(--font-display)">
          <textPath href="#badge-circle" textLength="486" lengthAdjust="spacing">APPRENDS MIEUX ✦ RÉVISE MALIN ✦ RÉUSSIS ✦</textPath>
        </text>
      </svg>
      <div className="relative w-[30%]">
        <Sparkle color={palette.ink} />
      </div>
    </div>
  )
}

export default function CallToAction() {
  return (
    <section id="rejoindre" className="scroll-mt-10 bg-cream px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] bg-forest-800 px-6 pb-20 pt-28 text-center text-cream sm:rounded-[3.5rem] sm:px-12 sm:py-24">
        {/* Décor */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_50%_40%,rgb(45_106_76/0.55),transparent_75%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(rgb(243_234_211/0.08)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />
        <Floating inView className="absolute left-[5%] top-[14%] hidden w-32 md:block lg:w-36" rotate={-24}>
          <Pencil />
        </Floating>
        <Floating inView delay={0.15} className="absolute bottom-[10%] left-[8%] hidden w-16 sm:block lg:w-20" rotate={-12}>
          <Notebook />
        </Floating>
        <Floating inView delay={0.3} className="absolute -right-4 bottom-6 w-24 sm:right-[6%] sm:bottom-[10%] sm:w-28 lg:w-32" rotate={10}>
          <GradCap />
        </Floating>
        <Floating inView delay={0.4} className="absolute left-[20%] top-[40%] hidden w-6 lg:block">
          <Sparkle />
        </Floating>
        <Floating inView delay={0.45} className="absolute right-[22%] top-[16%] hidden w-7 sm:block">
          <Sparkle color={palette.coral} />
        </Floating>

        <SpinningBadge className="absolute right-4 top-4 size-20 sm:right-10 sm:top-10 sm:size-28" />

        <div className="relative mx-auto flex max-w-3xl flex-col items-center">
          <h2 className="font-poster text-[clamp(2rem,4.6vw,3.75rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.01em] text-3d">
            {headline.map((word, i) => (
              <motion.span
                key={word}
                className="mx-[0.11em] inline-block"
                initial={{ opacity: 0, y: 50, rotate: 6 }}
                whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                viewport={{ once: true, amount: 0.6 }}
                transition={{ duration: 0.9, ease: easeOutExpo, delay: i * 0.07 }}
              >
                {word}
              </motion.span>
            ))}
          </h2>

          <Reveal delay={0.4}>
            <p className="mt-6 font-serif text-[clamp(1.4rem,2.6vw,2.1rem)] italic leading-tight text-cream/85 sm:mt-8">
              La tienne commence avec <span className="not-italic text-sun">UniGuide.</span>
            </p>
          </Reveal>

          <Reveal delay={0.55} className="mt-10 flex flex-col items-center gap-4">
            <Button to="/inscription">Rejoindre UniGuide</Button>
            <p className="max-w-xs text-sm leading-snug text-cream/60">
              Ton espace étudiant t’attend : cours, diagnostic, planning et assistant IA.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
