import { createContext, useContext } from 'react'

/**
 * Confirmation asynchrone dans une modale UniGuide (remplace window.confirm) :
 *   const ok = await confirm({
 *     title: 'Supprimer ce cours ?',
 *     item: { title, meta },            // l'objet concerné
 *     description: '…',                 // une phrase
 *     details: ['3 chapitres', …],      // conséquences réelles, une par ligne
 *     confirmLabel: 'Supprimer', cancelLabel, icon, danger: true,
 *   })
 */
export const ConfirmContext = createContext(async (input) => window.confirm(typeof input === 'string' ? input : input.title))

export const useConfirm = () => useContext(ConfirmContext)
