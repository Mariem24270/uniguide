/** Racine des pages QCM selon l'espace (étudiant ou enseignant). */
export const quizBase = (user) => (user.role === 'teacher' ? '/enseignant/qcm' : '/etudiant/qcm')

/** Couleur d'un score (ratio 0–1). */
export const scoreTone = (ratio) => (ratio >= 0.7 ? 'brand' : ratio >= 0.5 ? 'warn' : 'danger')
