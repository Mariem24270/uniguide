import { AnimatePresence, motion } from 'framer-motion'
import { EllipsisVertical } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/**
 * Petit menu « ⋮ » : items = [{ label, icon, onClick, danger }].
 * `trigger` remplace l'icône ⋮ (ex. bouton « Créer »), stylé par `triggerClassName`.
 */
export default function ActionMenu({ items, label = 'Actions', small = false, trigger, triggerClassName }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!items.length) return null
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={triggerClassName ?? (small ? 'icon-btn size-8' : 'icon-btn')}
      >
        {trigger ?? <EllipsisVertical className="size-4.5" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="menu"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.12 }}
            className="app absolute right-0 top-full z-30 mt-1 min-w-44 origin-top-right rounded-lg bg-white p-1 shadow-pop ring-1 ring-line"
          >
            {items.map(({ label: text, icon: Icon, onClick, danger }) => (
              <li key={text}>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    onClick()
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-ink/5 ${danger ? 'text-danger hover:bg-rose' : 'text-ink'}`}
                >
                  {Icon && <Icon className="size-3.5 opacity-70" />} {text}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}
