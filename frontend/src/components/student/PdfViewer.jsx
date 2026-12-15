import { AnimatePresence, motion } from 'framer-motion'
import { Download, LoaderCircle, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchDocument } from '../../lib/documents'
import { easeOutExpo } from '../../lib/motion'

export default function PdfViewer({ doc, onClose }) {
  const [state, setState] = useState({ id: null, url: null, error: null })

  useEffect(() => {
    if (!doc) return
    let url = null
    let cancelled = false
    fetchDocument(doc)
      .then((u) => {
        url = u
        if (!cancelled) setState({ id: doc.id, url: u, error: null })
        else URL.revokeObjectURL(u)
      })
      .catch((error) => !cancelled && setState({ id: doc.id, url: null, error }))
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      cancelled = true
      window.removeEventListener('keydown', onKey)
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc, onClose])

  const current = doc && state.id === doc.id

  return (
    <AnimatePresence>
      {doc && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={doc.title}
          className="fixed inset-0 z-50 flex items-stretch justify-center bg-forest-950/70 p-3 sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="flex w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white ring-[3px] ring-forest-900"
            initial={{ y: 30, scale: 0.98 }}
            animate={{ y: 0, scale: 1 }}
            exit={{ y: 30, scale: 0.98 }}
            transition={{ duration: 0.45, ease: easeOutExpo }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b-2 border-line px-5 py-3">
              <p className="min-w-0 flex-1 truncate font-display font-bold">{doc.title}</p>
              {current && state.url && (
                <a
                  href={state.url}
                  download={`${doc.title}.pdf`}
                  className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-2 text-sm font-bold text-cream"
                >
                  <Download className="size-4" /> <span className="hidden sm:inline">Télécharger</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="grid size-9 place-items-center rounded-full ring-1 ring-line-strong hover:bg-ink/[0.04]"
              >
                <X className="size-4.5" />
              </button>
            </div>
            <div className="relative flex-1 bg-forest-900/5">
              {!current ? (
                <div className="absolute inset-0 grid place-items-center">
                  <LoaderCircle className="size-7 animate-spin text-forest-600" />
                </div>
              ) : state.error ? (
                <p className="p-6 text-sm font-semibold text-danger">{state.error.message}</p>
              ) : (
                <iframe src={state.url} title={doc.title} className="absolute inset-0 size-full" />
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
