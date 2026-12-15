import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { useRef } from 'react'
import { easeOutExpo } from '../lib/motion'
import {
  Book,
  Bulb,
  Calculator,
  ChatBubble,
  Diploma,
  GradCap,
  Laptop,
  Notebook,
  Pencil,
  Ruler,
  Sparkle,
} from './illustrations'
import { palette } from './illustrations/palette'
import Button from './ui/Button'
import Floating from './ui/Floating'

const CoralSparkle = (props) => <Sparkle color={palette.coral} {...props} />
const PaperSparkle = (props) => <Sparkle color={palette.paper} {...props} />

/*
  Illustrations disposées autour du titre.
  `depth` règle l'amplitude du mouvement qui suit la souris : plus il est grand,
  plus l'objet semble proche. `front` place l'objet devant le titre.
  `fly` = [x, y, rotation] atteints quand le Hero a entièrement défilé :
  c'est la « dispersion au défilement » (les objets s'écartent, tournent et
  accompagnent le visiteur vers la section suivante).
  Sur mobile, seules celles sans `hidden` restent visibles.
*/
const illustrations = [
  // Plan éloigné
  { Component: Notebook, className: 'hidden md:block left-[19%] top-[15%] w-14', rotate: -14, depth: 0.3, fly: [-60, 260, -30] },
  { Component: Sparkle, className: 'left-[8%] top-[17%] w-5 md:left-[30%] md:top-[24%] md:w-6', depth: 0.3, fly: [-40, 200, 90] },
  { Component: PaperSparkle, className: 'hidden md:block left-[9%] top-[42%] w-5', depth: 0.25, fly: [-50, 220, 120] },
  { Component: ChatBubble, className: 'hidden md:block right-[27%] top-[13%] w-16 lg:w-20', rotate: 8, depth: 0.4, fly: [80, 300, 25] },
  { Component: CoralSparkle, className: 'right-[10%] top-[30%] w-5 md:right-[18%] md:top-[30%] md:w-7', depth: 0.35, fly: [60, 240, -90] },
  { Component: Calculator, className: 'hidden lg:block right-[25%] bottom-[7%] w-16', rotate: 12, depth: 0.4, fly: [90, 420, 35] },
  // Plan intermédiaire
  { Component: Pencil, className: 'hidden md:block left-[4%] top-[22%] w-28 lg:w-32', rotate: -38, depth: 0.7, fly: [-140, 520, -60] },
  { Component: Bulb, className: '-right-2 top-[13%] w-14 md:right-[8%] md:top-[15%] md:w-20', rotate: 14, depth: 0.8, fly: [120, 560, 40] },
  { Component: Ruler, className: 'hidden md:block right-[2%] top-[44%] w-36 lg:w-44', rotate: -62, depth: 0.6, fly: [160, 480, 50] },
  { Component: Diploma, className: 'hidden md:block left-[30%] bottom-[5%] w-28 lg:w-32', rotate: 6, depth: 0.6, fly: [-90, 620, -25] },
  // Premier plan
  { Component: Book, className: '-left-5 bottom-[4%] w-20 md:bottom-auto md:left-[2%] md:top-[54%] md:w-32 lg:w-40', rotate: 16, depth: 1.2, fly: [-180, 780, -45] },
  { Component: GradCap, className: 'hidden sm:block left-[12%] bottom-[7%] w-28 lg:w-32', rotate: -10, depth: 1, fly: [-120, 820, 30] },
  { Component: Laptop, className: '-right-6 bottom-[6%] w-28 md:right-[5%] md:bottom-[9%] md:w-36 lg:w-44', rotate: -8, depth: 1.3, fly: [180, 860, 25] },
  { Component: Sparkle, className: 'hidden md:block right-[29%] top-[47%] w-8', depth: 1.5, front: true, fly: [100, 700, 180] },
]

/**
 * Couche d'une illustration. Elle combine :
 * - le décalage selon la souris (profondeur) ;
 * - la dispersion au défilement (`progress` va de 0 à 1 pendant que le Hero défile).
 */
function DepthLayer({ mx, my, progress, depth, fly, className, children }) {
  const [flyX, flyY, flyRotate] = fly
  const x = useTransform([mx, progress], ([m, p]) => m * depth * 70 + p * flyX)
  const y = useTransform([my, progress], ([m, p]) => m * depth * 50 + p * flyY)
  const rotate = useTransform(progress, [0, 1], [0, flyRotate])
  const scale = useTransform(progress, [0, 1], [1, 1 + depth * 0.25])
  // Disparition en fondu à la fin, pour ne pas masquer la section suivante.
  const opacity = useTransform(progress, [0.55, 0.85], [1, 0])
  return (
    <motion.div style={{ x, y, rotate, scale, opacity }} className={`absolute ${className}`}>
      {children}
    </motion.div>
  )
}

const line = {
  hidden: { opacity: 0, y: 80, rotateX: -70 },
  show: (i) => ({
    opacity: 1,
    y: 0,
    rotateX: 0,
    transition: { duration: 1.1, ease: easeOutExpo, delay: 0.25 + i * 0.15 },
  }),
}

export default function Hero() {
  const sectionRef = useRef(null)
  const reduceMotion = useReducedMotion()

  // 0 quand le haut du Hero touche le haut de l'écran, 1 quand il a disparu.
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.4 })
  const noScroll = useMotionValue(0)
  const scatter = reduceMotion ? noScroll : progress

  // Le titre recule légèrement pendant que les objets se dispersent.
  const titleY = useTransform(scatter, [0, 1], [0, 160])
  const titleScale = useTransform(scatter, [0, 1], [1, 0.88])
  const titleOpacity = useTransform(scatter, [0, 0.85], [1, 0])

  // Position de la souris dans la section, de -0.5 à 0.5, lissée par un ressort.
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const mx = useSpring(pointerX, { stiffness: 70, damping: 20 })
  const my = useSpring(pointerY, { stiffness: 70, damping: 20 })

  // Inclinaison 3D du titre
  const rotateX = useTransform(my, [-0.5, 0.5], [22, 8])
  const rotateY = useTransform(mx, [-0.5, 0.5], [-12, 12])

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    pointerX.set((e.clientX - rect.left) / rect.width - 0.5)
    pointerY.set((e.clientY - rect.top) / rect.height - 0.5)
  }

  const handlePointerLeave = () => {
    pointerX.set(0)
    pointerY.set(0)
  }

  return (
    <section
      id="accueil"
      ref={sectionRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative isolate z-20 flex min-h-[100svh] items-center overflow-x-clip pb-20 pt-28 sm:pt-32"
    >
      {/* Fond */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_45%,rgb(45_106_76/0.35),transparent_75%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(243_234_211/0.08)_1px,transparent_1px)] [background-size:30px_30px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_70%)]" />
      </div>

      {/* Illustrations */}
      {illustrations.map(({ Component, className, depth, fly, front, rotate = 0 }, i) => (
        <DepthLayer
          key={i}
          mx={mx}
          my={my}
          progress={scatter}
          depth={depth}
          fly={fly}
          className={`${front ? 'z-20' : 'z-0'} ${className}`}
        >
          <Floating
            delay={0.2 + i * 0.05}
            duration={5 + (i % 4)}
            float={8 + depth * 6}
            rotate={rotate}
          >
            <Component />
          </Floating>
        </DepthLayer>
      ))}

      {/* Contenu */}
      <motion.div
        style={{ y: titleY, scale: titleScale, opacity: titleOpacity }}
        className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center px-5 text-center sm:px-8"
      >
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: easeOutExpo }}
          className="inline-flex items-center gap-2.5 rounded-full bg-cream/[0.06] py-1.5 pl-2.5 pr-4 text-xs font-semibold text-cream/85 ring-1 ring-inset ring-cream/15 backdrop-blur-sm sm:text-sm"
        >
          <span className="relative flex size-2">
            <span className="absolute inset-0 animate-ping rounded-full bg-sun opacity-70 motion-reduce:hidden" />
            <span className="relative size-2 rounded-full bg-sun" />
          </span>
          L’avenir de ton apprentissage commence ici
        </motion.p>

        {/* Titre en relief 3D */}
        <div className="mt-8 [perspective:1100px] sm:mt-10">
          <motion.h1
            style={{ rotateX, rotateY, rotateZ: -4 }}
            className="font-poster text-[clamp(2.9rem,14.5vw,4.25rem)] font-extrabold uppercase leading-[0.92] tracking-[-0.01em] text-cream [transform-style:preserve-3d] sm:text-[min(8.4vw,6.75rem)]"
            aria-label="Le savoir n’a plus de limites."
          >
            <motion.span aria-hidden="true" className="block text-3d" variants={line} custom={0} initial="hidden" animate="show">
              <span className="block sm:inline">Le savoir</span>{' '}
              <span className="block sm:inline">
                n’a{' '}
                <span className="font-serif font-normal normal-case italic tracking-normal text-sun text-3d-sun">
                  plus
                </span>
              </span>
            </motion.span>
            <motion.span
              aria-hidden="true"
              className="block text-3d"
              variants={line}
              custom={1}
              initial="hidden"
              animate="show"
            >
              de <span className="text-sun text-3d-sun">limites.</span>
            </motion.span>
          </motion.h1>
        </div>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75, duration: 1, ease: easeOutExpo }}
          className="mt-10 max-w-xl text-base leading-relaxed text-cream/75 sm:mt-12 sm:text-lg"
        >
          UniGuide t’accompagne tout au long du semestre grâce à{' '}
          <strong className="font-semibold text-cream">l’intelligence artificielle</strong>, au{' '}
          <strong className="font-semibold text-cream">suivi académique</strong> et à un{' '}
          <strong className="font-semibold text-cream">apprentissage personnalisé</strong>.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 1, ease: easeOutExpo }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <Button to="/inscription">Commencer maintenant</Button>
          <Button href="#fonctionnalites" variant="outline">
            Découvrir UniGuide
          </Button>
        </motion.div>
      </motion.div>
    </section>
  )
}
