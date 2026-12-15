import { apiFetch } from './api'

/**
 * Les PDF sont protégés (JWT) : on les récupère en blob puis on les affiche
 * dans une fenêtre intégrée. Le fichier n'a jamais d'URL publique.
 */
export async function fetchDocument(doc) {
  // `doc.fileUrl` permet de réutiliser la visionneuse dans l'espace enseignant.
  const blob = await apiFetch(doc.fileUrl ?? `/student/documents/${doc.id}/file/`, { responseType: 'blob' })
  return URL.createObjectURL(blob)
}

export async function downloadDocument(doc) {
  const url = await fetchDocument(doc)
  const a = document.createElement('a')
  a.href = url
  a.download = `${doc.title}.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
