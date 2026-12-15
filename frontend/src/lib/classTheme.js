/*
  Couleur propre à chaque classe (bannière, pastille, accents), choisie de façon
  stable à partir de son identifiant : une classe garde toujours la même couleur.
*/
const palette = [
  { base: '#1f6b4f', soft: '#e4f2eb', name: 'forêt' },
  { base: '#2f5d9e', soft: '#e6eef9', name: 'bleu' },
  { base: '#7b4bb0', soft: '#f1e9f9', name: 'violet' },
  { base: '#b9552c', soft: '#fbebe3', name: 'terre' },
  { base: '#0e7b8a', soft: '#e0f3f5', name: 'lagon' },
  { base: '#a83a5a', soft: '#f9e6ec', name: 'framboise' },
  { base: '#5f6a1c', soft: '#f0f2de', name: 'olive' },
  { base: '#3c4d8f', soft: '#e8eaf6', name: 'indigo' },
]

export const classTheme = (id = 0) => palette[Math.abs(Number(id)) % palette.length]

/** Couleur d'avatar d'une personne (même principe). */
const avatarColors = ['#1f6b4f', '#2f5d9e', '#7b4bb0', '#b9552c', '#0e7b8a', '#a83a5a', '#5f6a1c', '#3c4d8f', '#8a5a12']
export const avatarColor = (id = 0) => avatarColors[Math.abs(Number(id)) % avatarColors.length]

export function userInitials(user) {
  if (!user) return '?'
  if (user.initials) return user.initials
  const text = `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.trim()
  return (text || user.name?.[0] || user.email?.[0] || '?').toUpperCase()
}

export const classLink = (role, id, tab) =>
  `/${role === 'teacher' ? 'enseignant' : 'etudiant'}/classes/${id}${tab ? `?onglet=${tab}` : ''}`
