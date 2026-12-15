import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { navLinks } from '../data/content'
import { Sparkle } from './illustrations'
import Logo from './Logo'
import Button from './ui/Button'
import { easeOutExpo } from '../lib/motion'

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [hovered, setHovered] = useState(null)
  const { scrollY } = useScroll()

  // Fond flouté après quelques pixels, barre masquée quand on descend.
  useMotionValueEvent(scrollY, 'change', (y) => {
    const previous = scrollY.getPrevious() ?? 0
    setScrolled(y > 24)
    setHidden(y > previous && y > 480)
  })

  // Menu mobile : bloque le défilement et se ferme avec Échap.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false)
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)
  const isHidden = hidden && !menuOpen

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50 px-3 sm:px-5"
        animate={{ y: isHidden ? '-200%' : '0%' }}
        transition={{ duration: 0.45, ease: easeOutExpo }}
      >
        <nav
          aria-label="Navigation principale"
          className={`mx-auto mt-3 flex max-w-7xl items-center justify-between rounded-full px-3 transition-all duration-500 sm:px-5 ${
            scrolled && !menuOpen
              ? 'bg-forest-900/70 py-2 shadow-[0_10px_40px_-12px_rgb(0_0_0/0.6)] ring-1 ring-cream/10 backdrop-blur-xl'
              : 'py-4'
          }`}
        >
          <Logo onClick={closeMenu} />

          <ul className="hidden items-center lg:flex" onMouseLeave={() => setHovered(null)}>
            {navLinks.map((link) => (
              <li key={link.href} className="relative">
                <a
                  href={link.href}
                  onMouseEnter={() => setHovered(link.href)}
                  className="relative z-10 block whitespace-nowrap px-4 py-2 text-sm font-semibold text-cream/75 transition-colors hover:text-cream"
                >
                  {link.label}
                </a>
                {hovered === link.href && (
                  <motion.span
                    layoutId="nav-hover"
                    className="absolute inset-0 rounded-full bg-cream/10"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <Link
              to="/connexion"
              className="hidden rounded-full px-4 py-2 text-sm font-semibold text-cream/80 transition-colors hover:text-sun sm:block"
            >
              Se connecter
            </Link>
            <Button to="/inscription" size="sm" className="hidden sm:inline-flex">
              Commencer
            </Button>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="grid size-11 place-items-center rounded-full bg-cream/10 text-cream transition-colors hover:bg-sun hover:text-forest-900 lg:hidden"
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </nav>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="menu-mobile"
            className="fixed inset-0 z-40 flex flex-col overflow-hidden bg-forest-900 px-6 pb-10 pt-28 lg:hidden"
            initial={{ clipPath: 'circle(0% at 92% 6%)' }}
            animate={{ clipPath: 'circle(150% at 92% 6%)' }}
            exit={{ clipPath: 'circle(0% at 92% 6%)' }}
            transition={{ duration: 0.6, ease: easeOutExpo }}
          >
            <ul className="flex flex-col gap-2">
              {navLinks.map((link, i) => (
                <motion.li
                  key={link.href}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.07, duration: 0.6, ease: easeOutExpo }}
                >
                  <a
                    href={link.href}
                    onClick={closeMenu}
                    className="flex items-baseline gap-4 py-2 font-poster text-4xl font-extrabold uppercase leading-none text-cream transition-colors hover:text-sun"
                  >
                    <span className="font-sans text-sm font-bold text-sun">0{i + 1}</span>
                    {link.label}
                  </a>
                </motion.li>
              ))}
            </ul>
            <motion.div
              className="mt-auto flex flex-wrap items-center gap-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
            >
              <Button to="/inscription" size="lg" onClick={closeMenu}>
                Commencer
              </Button>
              <Link to="/connexion" className="px-2 py-3 font-display text-lg font-bold text-cream/80 hover:text-sun">
                Se connecter
              </Link>
            </motion.div>
            <div aria-hidden="true" className="pointer-events-none absolute -right-6 bottom-24 w-32 rotate-12">
              <Sparkle />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
