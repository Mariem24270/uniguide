import { Navigate, useParams, useSearchParams } from 'react-router'

// Anciennes adresses (« matières ») → page de la classe, en conservant l'onglet.
const tabs = { cours: 'travaux', evaluations: 'travaux', etudiants: 'notes' }

export default function RedirectToClass() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const tab = tabs[params.get('onglet')]
  return <Navigate to={`/enseignant/classes/${id}${tab ? `?onglet=${tab}` : ''}`} replace />
}
