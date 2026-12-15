/*
  Client HTTP de l'API UniGuide (Django REST).
  - ajoute le jeton d'accès JWT aux requêtes authentifiées ;
  - renouvelle automatiquement le jeton expiré grâce au jeton de rafraîchissement ;
  - transforme les erreurs DRF en messages lisibles (ApiError).
*/

const ACCESS_KEY = 'uniguide.access'
const REFRESH_KEY = 'uniguide.refresh'

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY)
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY)
  },
  save({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access)
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
  },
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

/** Renouvelle le jeton d'accès (une seule requête même si plusieurs appels échouent en même temps). */
async function refreshAccessToken() {
  if (!tokenStore.refresh) return false
  refreshing ??= fetch('/api/auth/token/refresh/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh: tokenStore.refresh }),
  })
    .then(async (res) => {
      if (!res.ok) return false
      tokenStore.save(await res.json())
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
        ...(auth && tokenStore.access && { Authorization: `Bearer ${tokenStore.access}` }),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    })

  let response
  try {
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
