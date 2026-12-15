/*
  Google Identity Services — flux « code d'autorisation » en mode popup.

  Le navigateur obtient seulement un code à usage unique. C'est le backend qui
  l'échange contre un jeton d'identité et le vérifie (signature, audience, e-mail vérifié).
  Le secret client n'est donc jamais exposé dans le front-end.
*/

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''

export class GoogleSignInError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code // 'not-configured' | 'script' | 'cancelled' | 'popup-blocked' | 'denied' | 'state'
  }
}

let scriptPromise = null

/** Charge le script Google une seule fois (appelé dès l'affichage du bouton). */
export function loadGoogleScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  scriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = null
      script.remove()
      reject(new GoogleSignInError('script', 'Impossible de charger le service Google. Vérifie ta connexion.'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

/**
 * Ouvre la fenêtre Google (choix du compte + autorisation)
 * et renvoie le code d'autorisation à transmettre au backend.
 */
export async function requestGoogleAuthCode() {
  if (!GOOGLE_CLIENT_ID) {
    throw new GoogleSignInError('not-configured', 'La connexion avec Google n’est pas encore configurée.')
  }
  await loadGoogleScript()

  // Valeur aléatoire renvoyée telle quelle par Google : protège contre les réponses forgées.
  const state = crypto.randomUUID()

  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initCodeClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      ux_mode: 'popup',
      select_account: true,
      state,
      callback: (response) => {
        if (response.error) {
          reject(new GoogleSignInError('denied', 'L’autorisation Google a été refusée.'))
        } else if (response.state !== state) {
          reject(new GoogleSignInError('state', 'Réponse Google inattendue. Réessaie.'))
        } else {
          resolve(response.code)
        }
      },
      error_callback: (error) => {
        if (error?.type === 'popup_closed') {
          reject(new GoogleSignInError('cancelled', 'Connexion Google annulée.'))
        } else if (error?.type === 'popup_failed_to_open') {
          reject(new GoogleSignInError('popup-blocked', 'La fenêtre Google a été bloquée par le navigateur.'))
        } else {
          reject(new GoogleSignInError('denied', 'La connexion avec Google a échoué.'))
        }
      },
    })
    client.requestCode()
  })
}
