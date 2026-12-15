import { AnimatePresence } from 'framer-motion'
import { useCallback, useState } from 'react'
import About from '../components/About'
import CallToAction from '../components/CallToAction'
import Features from '../components/Features'
import Footer from '../components/Footer'
import Hero from '../components/Hero'
import HowItWorks from '../components/HowItWorks'
import Loader from '../components/Loader'
import Marquee from '../components/Marquee'
import Navbar from '../components/Navbar'

const INTRO_KEY = 'uniguide.intro-seen'

export default function Home() {
  // L'écran d'ouverture n'est joué qu'une fois par session de navigation.
  const [loading, setLoading] = useState(() => !sessionStorage.getItem(INTRO_KEY))
  const handleLoaded = useCallback(() => {
    sessionStorage.setItem(INTRO_KEY, '1')
    setLoading(false)
  }, [])

  return (
    <>
      <AnimatePresence>{loading && <Loader key="loader" onComplete={handleLoaded} />}</AnimatePresence>

      {/* La page est montée à la fin du chargement : ses animations
          d'entrée démarrent pendant que l'écran de chargement se lève. */}
      {!loading && (
        <>
          <a
            href="#contenu"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-sun focus:px-4 focus:py-2 focus:font-bold focus:text-forest-900"
          >
            Aller au contenu
          </a>
          <Navbar />
          <main id="contenu">
            <Hero />
            <Marquee />
            <Features />
            <HowItWorks />
            <About />
            <CallToAction />
          </main>
          <Footer />
        </>
      )}
    </>
  )
}
