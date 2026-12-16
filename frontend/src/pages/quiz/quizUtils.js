/** Racine des pages QCM (espace étudiant). */
export const QUIZ_BASE = '/etudiant/qcm'

/** Couleur d'un score (ratio 0–1). */
export const scoreTone = (ratio) => (ratio >= 0.7 ? 'brand' : ratio >= 0.5 ? 'warn' : 'danger')

/** Couleur de trait (anneaux, barres) correspondant à un score. */
export const scoreStroke = { brand: 'text-sage-600', warn: 'text-honey-600', danger: 'text-[#b4452f]' }

export const difficulties = [
  { value: 'easy', label: 'Facile', hint: 'Définitions et notions clés' },
  { value: 'medium', label: 'Moyen', hint: 'Compréhension et application' },
  { value: 'hard', label: 'Difficile', hint: 'Raisonnement et cas pratiques' },
]

export const kinds = [
  { value: 'single', label: 'Choix unique', hint: 'Une seule bonne réponse par question' },
  { value: 'multiple', label: 'Choix multiples', hint: 'Plusieurs bonnes réponses par question' },
]

/** Situation d'un QCM du point de vue de l'étudiant. */
export function quizState(quiz) {
  if (quiz.status === 'generating') return 'generating'
  if (quiz.status === 'failed') return 'failed'
  if (quiz.submitted_at) return 'done'
  return quiz.answered > 0 ? 'started' : 'new'
}

/** Même mot partout pour un niveau (« Moyen »), quel que soit le libellé du serveur. */
export const difficultyLabel = (quiz) => difficulties.find((d) => d.value === quiz.difficulty)?.label ?? quiz.difficulty_label

/** Le titre est toujours « QCM — sujet » : dans la page QCM, seul le sujet est utile. */
export const quizSubjectTitle = (quiz) => quiz.title.replace(/^QCM\s+—\s+/, '')
