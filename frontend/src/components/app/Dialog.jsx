import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { easeOutExpo } from '../../lib/motion'

// Fenêtres ouvertes, la plus récente en dernier : seule celle du dessus répond au clavier.
const stack = []
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'

const tones = {
  brand: { band: 'bg-forest-700', glow: 'rgba(242,219,125,0.4)', icon: 'bg-white/10 text-sun ring-white/15' },
  danger: { band: 'bg-[#5b2217]', glow: 'rgba(242,160,143,0.45)', icon: 'bg-white/10 text-[#ffc9bb] ring-white/15' },
}

/**
 * Fenêtre modale UniGuide : bandeau de titre, contenu défilant, pied d'actions toujours visible
 * (voir DialogFooter). Centrée sur ordinateur, feuille glissant depuis le bas sur mobile.
 * Un clic à l'extérieur ne ferme pas une fenêtre dans laquelle on a commencé à écrire.
 */
export default function Dialog(props) {
  return createPortal(<AnimatePresence>{props.open && <Panel {...props} />}</AnimatePresence>, document.body)
}

function Panel({ onClose, title, description, icon: Icon, tone = 'brand', role = 'dialog', size = 'max-w-lg', actions, flush = false, children }) {
  const titleId = useId()
  const descId = useId()
  const panel = useRef(null)
  const touched = useRef(false)
  const close = useRef(onClose)
  const nudge = useAnimationControls()
  const sheet = useMediaQuery('(max-width: 639px)')
  const t = tones[tone]

  useEffect(() => {
    close.current = onClose
  }, [onClose])

  useEffect(() => {
    const token = {}
    stack.push(token)
    const previous = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const onKey = (e) => {
      if (stack.at(-1) !== token) return
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent)
      const edge = e.shiftKey ? items[0] : items.at(-1)
      if (document.activeElement === edge || !panel.current.contains(document.activeElement)) {
        e.preventDefault()
        ;(e.shiftKey ? items.at(-1) : items[0])?.focus()
      }
    }
    window.addEventListener('keydown', onKey)

    // Premier champ utile ; à défaut la fenêtre elle-même (jamais un bouton dangereux).
    if (!panel.current.contains(document.activeElement)) {
      const first = panel.current.querySelector('[data-autofocus]') ?? (window.innerWidth > 639 && panel.current.querySelector('form input:not([type=radio]):not([type=checkbox]), form textarea'))
      ;(first || panel.current).focus({ preventScroll: true })
    }
    return () => {
      stack.splice(stack.indexOf(token), 1)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [])

  const clickOutside = () => {
    if (touched.current) nudge.start({ scale: [1, 1.012, 1], transition: { duration: 0.25 } })
    else onClose()
  }

  return (
    <motion.div
      className="app fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      transition={{ duration: 0.22 }}
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault() // garde le focus dans la fenêtre
        clickOutside()
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[#0a1d15]/50 backdrop-blur-[6px]" />
      <motion.div
        className={`flex w-full justify-center ${size}`}
        initial={sheet ? { y: '100%' } : { opacity: 0, y: 16, scale: 0.97 }}
        animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
        exit={sheet ? { y: '100%', transition: { duration: 0.2 } } : { opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.14 } }}
        transition={{ duration: 0.38, ease: easeOutExpo }}
      >
        <motion.div
          ref={panel}
          animate={nudge}
          role={role}
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descId : undefined}
          tabIndex={-1}
          onInput={() => (touched.current = true)}
          onClick={(e) => e.target.closest('form [aria-pressed]') && (touched.current = true)}
          className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[22px] bg-white text-ink shadow-[0_32px_80px_-24px_rgba(6,19,13,0.6)] outline-none! sm:max-h-[calc(100dvh-3rem)] sm:rounded-[22px]"
        >
          <header className={`relative shrink-0 overflow-hidden px-5 pb-5 pt-6 text-white sm:px-7 sm:pt-5 ${t.band}`}>
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-[0.13] [background-image:radial-gradient(rgba(243,234,211,0.9)_1px,transparent_1px)] [background-size:14px_14px] [mask-image:linear-gradient(100deg,transparent_35%,black)]"
            />
            <div
              aria-hidden="true"
              className="absolute -right-16 -top-28 size-64 rounded-full"
              style={{ background: `radial-gradient(circle, ${t.glow}, transparent 65%)` }}
            />
            <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/30 sm:hidden" />
            <div className="relative flex items-center gap-4">
              {Icon && (
                <span className={`grid size-11 shrink-0 place-items-center rounded-[13px] ring-1 ring-inset ${t.icon}`}>
                  <Icon className="size-5" strokeWidth={1.8} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-balance text-[18px] font-semibold leading-snug tracking-[-0.02em]">
                  {title}
                </h2>
                {description && (
                  <p id={descId} className="mt-1 text-[13px] leading-relaxed text-cream/75">
                    {description}
                  </p>
                )}
              </div>
              {actions}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="-mr-2 grid size-9 shrink-0 place-items-center self-start rounded-full text-cream/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-sun!"
              >
                <X className="size-4.5" />
              </button>
            </div>
          </header>
          <div className={flush ? 'flex min-h-0 flex-1 flex-col' : 'overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-7 sm:pb-6 sm:pt-6'}>
            {children}
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
