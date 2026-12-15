import { useCallback, useRef, useState } from 'react'
import { ConfirmContext } from '../../lib/confirm'
import ConfirmDialog from './ConfirmDialog'

const DANGER = /supprimer|désactiver|retirer/i

/** Fournit `confirm()` (promesse booléenne) à toute l'application. */
export default function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback((input) => {
    const req = typeof input === 'string' ? { title: input } : input
    return new Promise((resolve) => {
      resolver.current = resolve
      setRequest({ danger: DANGER.test(req.title), ...req })
    })
  }, [])

  const settle = (value) => {
    resolver.current?.(value)
    resolver.current = null
    setRequest(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog
        open={Boolean(request)}
        onClose={() => settle(false)}
        onConfirm={() => settle(true)}
        title={request?.title ?? ''}
        confirmLabel={request?.confirmLabel ?? (request?.danger ? 'Confirmer' : 'Continuer')}
        danger={request?.danger}
      >
        {request?.description}
      </ConfirmDialog>
    </ConfirmContext.Provider>
  )
}
