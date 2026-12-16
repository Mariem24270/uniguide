/*
  Client HTTP de l'API UniGuide (Django REST).
  - ajoute le jeton d'accès JWT aux requêtes authentifiées ;
  - renouvelle automatiquement le jeton expiré ;
  - transforme les erreurs DRF en messages lisibles (ApiError).
*/

/*
  Sécurité de la session : aucun jeton n'est écrit dans le navigateur.
  - jeton d'accès (15 min) : seulement en mémoire ;
  - jeton de renouvellement : cookie HttpOnly posé par le serveur, illisible ici.
  localStorage ne garde que l'identifiant du compte, pour savoir s'il faut tenter de reprendre
  la session et pour prévenir les autres onglets d'une connexion ou d'une déconnexion.
*/
export const SESSION_KEY = 'uniguide.session'
let accessToken = null

// Anciennes versions : les jetons étaient stockés ici.
localStorage.removeItem('uniguide.access')
localStorage.removeItem('uniguide.refresh')

export const session = {
  get exists() {
    return localStorage.getItem(SESSION_KEY) !== null
  },
  start({ access, user }) {
    accessToken = access
    localStorage.setItem(SESSION_KEY, String(user.id))
  },
  clear() {
    accessToken = null
    localStorage.removeItem(SESSION_KEY)
  },
}

const AJAX = { 'X-Requested-With': 'XmlHttpRequest' }

/** Déconnexion côté serveur : le jeton de renouvellement est révoqué et le cookie supprimé. */
export function revokeSession() {
  return fetch('/api/auth/session/', { method: 'DELETE', headers: AJAX, keepalive: true }).catch(() => {})
}

export class ApiError extends Error {
  constructor(status, data) {
    super(ApiError.messageFrom(status, data))
    this.status = status
    this.data = data
    this.fieldErrors = ApiError.fieldErrorsFrom(data)
  }

  static messageFrom(status, data) {
    if (status === 0) return 'Le serveur est injoignable. Vérifie ta connexion et réessaie.'
    if (status === 429 && data?.detail?.startsWith('Trop d’essais')) return data.detail
    if (status === 429) return 'Trop de tentatives. Patiente une minute avant de réessayer.'
    if (data?.detail) return data.detail
    if (data?.non_field_errors?.[0]) return data.non_field_errors[0]
    if (Array.isArray(data) && data[0]) return data[0]
    if (status >= 500) return 'Une erreur est survenue sur le serveur.'
    return 'Certaines informations sont invalides.'
  }

  /** { champ: 'premier message' } à partir de la réponse DRF. */
  static fieldErrorsFrom(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {}
    return Object.fromEntries(
      Object.entries(data)
        .filter(([key]) => key !== 'detail' && key !== 'non_field_errors')
        .map(([key, value]) => [key, Array.isArray(value) ? String(value[0]) : String(value)]),
    )
  }
}

let refreshing = null

/** Un seul onglet à la fois : chaque renouvellement remplace le cookie, l'ancien n'est plus accepté. */
const oneTabAtATime = (task) => (navigator.locks ? navigator.locks.request('uniguide.session', task) : task())

/** Renouvelle le jeton d'accès (une seule requête même si plusieurs appels échouent en même temps). */
async function refreshAccessToken() {
  if (!session.exists) return false
  refreshing ??= oneTabAtATime(() => fetch('/api/auth/session/', { method: 'POST', headers: AJAX }))
    .then(async (res) => {
      if (!res.ok) return false
      accessToken = (await res.json()).access
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/**
 * Appel à l'API. `responseType: 'blob'` renvoie le fichier brut (PDF protégé par exemple) ;
 * sinon la réponse JSON.
 */
export async function apiFetch(path, { method = 'GET', body, auth = true, headers = {}, responseType = 'json' } = {}) {
  const isForm = body instanceof FormData
  const send = () =>
    fetch(`/api${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        ...AJAX,
        ...(auth && accessToken && { Authorization: `Bearer ${accessToken}` }),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })

  let response
  try {
    // Après un rechargement de page, la mémoire est vide : on reprend d'abord la session.
    if (auth && !accessToken) await refreshAccessToken()
    response = await send()
    if (response.status === 401 && auth && (await refreshAccessToken())) {
      response = await send()
    }
  } catch {
    throw new ApiError(0, null)
  }

  if (response.ok && responseType === 'blob') return response.blob()
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, data)
  return data
}
