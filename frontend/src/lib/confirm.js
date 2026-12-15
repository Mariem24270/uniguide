import { createContext, useContext } from 'react'

/**
 * Confirmation asynchrone dans une modale UniGuide (remplace window.confirm) :
 *   if (!(await confirm('Supprimer ce cours ?'))) return
 *   confirm({ title, description, confirmLabel, danger })
 */
export const ConfirmContext = createContext(async (input) => window.confirm(typeof input === 'string' ? input : input.title))

export const useConfirm = () => useContext(ConfirmContext)
