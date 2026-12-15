import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { ToastContext } from '../../lib/toast'

const tones = {
  success: { icon: CircleCheck, color: 'text-sage-600' },
  error: { icon: CircleAlert, color: 'text-danger' },
  info: { icon: Info, color: 'text-muted' },
}

/** Fournit `toast()` à l'application et affiche les messages en bas à droite. */
export default function Toaster({ children }) {
  const [items, setItems] = useState([])
  const seq = useRef(0)

  const dismiss = useCallback((id) => setItems((list) => list.filter((t) => t.id !== id)), [])
  const toast = useCallback(
    (input) => {
      const t = typeof input === 'string' ? { title: input } : input
      const id = ++seq.current
      setItems((list) => [...list.slice(-3), { id, tone: 'success', ...t }])
      setTimeout(() => dismiss(id), t.tone === 'error' ? 6000 : 3500)
    },
    [dismiss],
  )
  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const { icon: Icon, color } = tones[t.tone] ?? tones.info
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                role={t.tone === 'error' ? 'alert' : 'status'}
                className="app pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-3.5 shadow-pop ring-1 ring-line"
              >
                <Icon className={`mt-px size-4.5 shrink-0 ${color}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-[12.5px] text-muted">{t.description}</p>}
                </div>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Fermer" className="-m-1 grid size-6 place-items-center rounded text-subtle hover:bg-ink/5 hover:text-ink">
                  <X className="size-3.5" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
