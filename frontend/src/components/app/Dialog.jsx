import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect, useId } from 'react'
import { easeOutExpo } from '../../lib/motion'

/** Fenêtre modale accessible (Échap pour fermer, clic à l'extérieur). */
export default function Dialog({ open, onClose, title, description, children, size = 'max-w-lg' }) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="app fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-[#0c1611]/40 p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`w-full ${size} rounded-xl bg-white p-5 text-ink shadow-[0_24px_64px_-16px_rgba(12,22,17,0.35)] ring-1 ring-line sm:p-6`}
            initial={{ y: 8, scale: 0.985, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 6, scale: 0.985, opacity: 0 }}
            transition={{ duration: 0.22, ease: easeOutExpo }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start gap-4">
              <div className="flex-1">
                <h2 id={titleId} className="text-[16px] font-semibold tracking-tight">
                  {title}
                </h2>
                {description && <p className="mt-1 text-[13px] leading-relaxed text-muted">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="-mr-1.5 -mt-1 grid size-8 shrink-0 place-items-center rounded-md text-subtle hover:bg-ink/5 hover:text-ink"
              >
                <X className="size-4.5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
