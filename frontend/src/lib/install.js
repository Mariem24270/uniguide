import { useSyncExternalStore } from 'react'

/*
  Installation de UniGuide sur l'écran d'accueil (PWA).
  - Android / ordinateur (Chrome, Edge) : le navigateur envoie « beforeinstallprompt », qu'on garde pour le bouton ;
  - iPhone / iPad : aucun événement n'existe, on explique le geste à faire.
*/
let promptEvent = null
const listeners = new Set()
const notify = () => listeners.forEach((listener) => listener())

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true

const isApple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptEvent = event
  notify()
})
window.addEventListener('appinstalled', () => {
  promptEvent = null
  notify()
})

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const currentMode = () => {
  if (isStandalone()) return null
  if (promptEvent) return 'prompt'
  return isApple ? 'apple' : null
}

/** 'prompt' (bouton direct), 'apple' (explication à afficher) ou null (déjà installée, ou impossible ici). */
export const useInstallMode = () => useSyncExternalStore(subscribe, currentMode)

export function promptInstall() {
  const event = promptEvent
  promptEvent = null // un même événement ne peut servir qu'une fois
  notify()
  return event?.prompt()
}

// En développement, un service worker gênerait le rechargement automatique de Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
