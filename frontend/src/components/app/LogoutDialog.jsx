import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, LogOut } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { easeOutExpo } from '../../lib/motion'

const spring = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 }

/**
 * Confirmation de déconnexion : carte centrée sur ordinateur et tablette, feuille glissant
 * depuis le bas sur mobile. Le focus part sur « Rester connecté » (choix sans risque).
 */
export default function LogoutDialog({ open, onClose, onConfirm }) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef(null)
  const stayRef = useRef(null)
  const sheet = useMediaQuery('(max-width: 639px)')

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      // Garde le focus clavier dans la fenêtre.
      if (e.key === 'Tab' && panelRef.current) {
        const items = panelRef.current.querySelectorAll('button')
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => stayRef.current?.focus(), 60)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [open, onClose])


  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="app fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          transition={{ duration: 0.25 }}
          onMouseDown={onClose}
        >
          {/* Voile : vert profond translucide + flou léger, l'application reste devinable derrière. */}
          <div aria-hidden className="absolute inset-0 bg-[#0a1d15]/45 backdrop-blur-[6px]" />

          <motion.div
            ref={panelRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onMouseDown={(e) => e.stopPropagation()}
            initial={sheet ? { y: '100%' } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
            exit={sheet ? { y: '100%', transition: { duration: 0.22, ease: [0.4, 0, 1, 1] } } : { opacity: 0, y: 10, scale: 0.97, transition: { duration: 0.16 } }}
            transition={spring}
            className="relative w-full overflow-hidden rounded-t-[22px] bg-[#fbf8f1] text-ink shadow-[0_32px_80px_-24px_rgba(6,19,13,0.55),0_0_0_1px_rgba(19,32,26,0.06)] sm:max-w-[360px] sm:rounded-[22px]"
          >
            {/* Bandeau vert : lueur miel et fine trame, l'identité UniGuide sans surcharge. */}
            <div className="relative h-[72px] overflow-hidden bg-[#163a2a]">
              <div
                aria-hidden
                className="absolute inset-0 opacity-[0.14]"
                style={{
                  backgroundImage: 'radial-gradient(rgba(243,234,211,0.9) 1px, transparent 1px)',
                  backgroundSize: '14px 14px',
                  maskImage: 'linear-gradient(to bottom, black, transparent 85%)',
                }}
              />
              <motion.div
                aria-hidden
                className="absolute -right-12 -top-24 size-48 rounded-full bg-[radial-gradient(circle,rgba(242,219,125,0.45),transparent_65%)]"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.9, ease: easeOutExpo }}
              />
              <div aria-hidden className="absolute -bottom-20 -left-10 size-40 rounded-full bg-[radial-gradient(circle,rgba(169,216,184,0.22),transparent_70%)]" />
              {sheet && <span aria-hidden className="absolute left-1/2 top-2.5 h-1 w-10 -translate-x-1/2 rounded-full bg-[#f3ead3]/35" />}
              <p className="absolute left-4 top-3.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#f3ead3]/50">
                UniGuide
              </p>
            </div>

            {/* Médaillon de l'icône, à cheval sur le bandeau et le corps. */}
            <motion.div
              className="relative z-10 mx-auto -mt-8 grid size-16 place-items-center rounded-[18px] bg-[#fbf8f1] p-1.5 shadow-[0_10px_30px_-12px_rgba(6,19,13,0.45)]"
              initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ ...spring, delay: 0.08 }}
            >
              <div className="relative grid size-full place-items-center rounded-[14px] bg-gradient-to-br from-[#1f4d38] to-[#0f2a1e] ring-1 ring-inset ring-white/10">
                <motion.span
                  initial={{ x: -4 }}
                  animate={{ x: [-4, 3, 0] }}
                  transition={{ delay: 0.3, duration: 0.7, ease: easeOutExpo }}
                >
                  <LogOut className="size-5 text-[#f2db7d]" strokeWidth={1.7} />
                </motion.span>
                <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-[#f2db7d] ring-2 ring-[#fbf8f1]" />
              </div>
            </motion.div>

            <motion.div
              className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-center sm:pb-5"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.45, ease: easeOutExpo }}
            >
              <h2 id={titleId} className="text-[18px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                Vous souhaitez nous <span className="font-serif text-[1.15em] font-normal italic tracking-normal text-[#1c4a35]">quitter</span> ?
              </h2>
              <p id={descId} className="mx-auto mt-2 max-w-[34ch] text-[13px] leading-relaxed text-muted">
                Votre session UniGuide sera fermée sur cet appareil. Vous pourrez retrouver votre espace à tout moment en vous
                reconnectant.
              </p>

              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  ref={stayRef}
                  type="button"
                  onClick={onClose}
                  className="h-10 w-full shrink-0 rounded-xl bg-white sm:w-auto sm:flex-1 px-4 whitespace-nowrap text-[13px] font-medium text-ink ring-1 ring-[#e3dcc6] transition hover:bg-[#f3ead3]/50 hover:ring-[#d6cdb1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1c4a35]/40 active:scale-[0.98]"
                >
                  Rester connecté
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className="group inline-flex h-10 w-full shrink-0 items-center sm:w-auto sm:flex-1 justify-center gap-2 rounded-xl bg-[#0f2a1e] px-4 whitespace-nowrap text-[13px] font-medium text-[#f3ead3] shadow-[0_8px_20px_-10px_rgba(6,19,13,0.7),inset_0_1px_0_rgba(255,255,255,0.08)] transition hover:bg-[#0a1d15] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2db7d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#fbf8f1] active:scale-[0.98]"
                >
                  Se déconnecter
                  <ArrowRight className="size-3.5 text-[#f2db7d] transition-transform duration-300 group-hover:translate-x-0.5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
