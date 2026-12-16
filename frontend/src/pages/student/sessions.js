import { BookOpen, ListChecks, Target } from 'lucide-react'

/** Types de séance du planning de révision : icône, teinte et action proposée. */
export const kindStyle = {
  review: { icon: BookOpen, tone: 'bg-sage text-sage-600', cta: 'Ouvrir le cours', plan: 'Relis le cours et note ce qui reste flou' },
  practice: { icon: ListChecks, tone: 'bg-honey/60 text-honey-600', cta: 'Faire un QCM', plan: 'Teste-toi avec un QCM corrigé et expliqué' },
  exam: { icon: Target, tone: 'bg-rose text-[#a8432f]', cta: 'Préparer', plan: 'Prépare l’évaluation avec les supports du cours' },
}

/** Page où travailler une séance. */
export function sessionLink(s) {
  if (s.kind === 'practice' && s.course) return `/etudiant/qcm?cours=${s.course.id}${s.chapter ? `&chapitre=${s.chapter.id}` : ''}`
  if (s.course) return `/etudiant/cours/${s.course.id}`
  return '/etudiant/diagnostic'
}

/** 90 → « 1 h 30 » */
export function formatMinutes(total) {
  const h = Math.floor(total / 60)
  const m = total % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/** « dans 3 jours », « demain », « aujourd’hui » */
export const inDays = (n) => (n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`)
