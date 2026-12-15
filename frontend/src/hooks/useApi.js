import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

/**
 * Charge une ressource de l'API : { data, error, loading, reload }.
 * Passe `null` comme chemin pour ne rien charger.
 */
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    let cancelled = false
    apiFetch(path)
      .then((data) => !cancelled && setState({ path, data, error: null }))
      .catch((error) => !cancelled && setState({ path, data: null, error }))
    return () => {
      cancelled = true
    }
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const current = state.path === path
  return {
    data: current ? state.data : null,
    error: current ? state.error : null,
    loading: Boolean(path) && !current,
    reload,
  }
}
