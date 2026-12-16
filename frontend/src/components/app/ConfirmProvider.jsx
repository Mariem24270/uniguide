import { useCallback, useRef, useState } from 'react'
import { ConfirmContext } from '../../lib/confirm'
import ConfirmDialog from './ConfirmDialog'

/** Fournit `confirm()` (promesse booléenne) à toute l'application. */
export default function ConfirmProvider({ children }) {
  // La demande reste en mémoire pendant l'animation de fermeture : le texte ne disparaît pas d'un coup.
  const [request, setRequest] = useState({})
  const [open, setOpen] = useState(false)
  const resolver = useRef(null)

  const confirm = useCallback((input) => {
    resolver.current?.(false)
    return new Promise((resolve) => {
      resolver.current = resolve
      setRequest(typeof input === 'string' ? { title: input } : input)
      setOpen(true)
    })
  }, [])

  const settle = (value) => {
    resolver.current?.(value)
    resolver.current = null
    setOpen(false)
  }

  const { description, ...props } = request
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog {...props} open={open} onClose={() => settle(false)} onConfirm={() => settle(true)}>
        {description}
      </ConfirmDialog>
    </ConfirmContext.Provider>
  )
}
