import { Download, FileText, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fetchDocument } from '../../lib/documents'
import Dialog from '../app/Dialog'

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
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc])

  const current = doc && state.id === doc.id

  return (
    <Dialog
      open={Boolean(doc)}
      onClose={onClose}
      icon={FileText}
      title={doc?.title}
      size="sm:max-w-5xl"
      flush
      actions={
        current &&
        state.url && (
          <a
            href={state.url}
            download={`${doc.title}.pdf`}
            aria-label="Télécharger le PDF"
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-sun px-3.5 text-[13px] font-semibold text-forest-900 transition-colors hover:bg-[#f7e594]"
          >
            <Download className="size-4" /> <span className="hidden sm:inline">Télécharger</span>
          </a>
        )
      }
    >
      <div className="relative h-[78dvh] bg-canvas">
        {!current ? (
          <div className="absolute inset-0 grid place-items-center">
            <LoaderCircle className="size-7 animate-spin text-sage-600" />
          </div>
        ) : state.error ? (
          <p role="alert" className="p-6 text-[14px] text-danger">
            {state.error.message}
          </p>
        ) : (
          <iframe src={state.url} title={doc.title} className="absolute inset-0 size-full" />
        )}
      </div>
    </Dialog>
  )
}
