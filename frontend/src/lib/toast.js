import { createContext, useContext } from 'react'

/** Notifications éphémères (« toasts ») : retour visuel après chaque action. */
export const ToastContext = createContext({ toast: () => {} })

/**
 * const { toast } = useToast()
 * toast('Matière ajoutée')  ·  toast({ title, description, tone: 'success' | 'error' | 'info' })
 */
export const useToast = () => useContext(ToastContext)
