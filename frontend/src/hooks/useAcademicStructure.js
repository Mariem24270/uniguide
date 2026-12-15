import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

let cache = null

/** Établissements → filières → semestres (chargés une seule fois). */
export function useAcademicStructure() {
  const [state, setState] = useState(() => ({ data: cache, error: null, loading: !cache }))

  useEffect(() => {
    if (cache) return
    let cancelled = false
    apiFetch('/academics/structure/', { auth: false })
      .then((data) => {
        cache = data
        if (!cancelled) setState({ data, error: null, loading: false })
      })
      .catch((error) => {
        if (!cancelled) setState({ data: null, error, loading: false })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
