import {
  BookOpen,
  Bot,
  CalendarCheck,
  Compass,
  GraduationCap,
  Lightbulb,
  ListChecks,
  ScanSearch,
  Sprout,
  TrendingUp,
} from 'lucide-react'

/*
  Contenu statique de la page d'accueil.
  Tout le texte est centralisé ici pour pouvoir le modifier
  sans toucher à la mise en page des composants.
*/

export const navLinks = [
  { label: 'Accueil', href: '#accueil' },
  { label: 'Fonctionnalités', href: '#fonctionnalites' },
  { label: 'Comment ça marche', href: '#comment-ca-marche' },
  { label: 'À propos', href: '#a-propos' },
]

export const marqueeItems = [
  'Assistant IA',
  'Diagnostic académique',
  'Planning intelligent',
  'Cours & ressources',
  'Exercices & QCM',
  'Suivi de progression',
]

// `visual` correspond à une maquette dans components/features/FeatureVisuals.jsx
// `tone` correspond à une couleur de fond définie dans FeaturePanel.jsx
export const features = [
  {
    id: 'assistant',
    title: 'Assistant IA',
    tagline: 'Pose tes questions, comprends tes cours.',
    description:
      'Un assistant pédagogique qui répond à partir des cours publiés par tes enseignants : explications simples, exemples, résumés, et toujours la source citée.',
    tags: ['Questions-réponses', 'Résumés', 'Sources citées'],
    icon: Bot,
    tone: 'sun',
    visual: 'assistant',
  },
  {
    id: 'diagnostic',
    title: 'Diagnostic',
    tagline: 'Repère tes points forts et tes difficultés.',
    description:
      'UniGuide analyse tes notes et tes résultats d’exercices pour identifier les matières — et les chapitres — à travailler en priorité, avec des explications claires.',
    tags: ['Moyennes par matière', 'Priorités', 'Recommandations'],
    icon: ScanSearch,
    tone: 'cream',
    visual: 'diagnostic',
  },
  {
    id: 'planning',
    title: 'Planning',
    tagline: 'Organise tes révisions sans stress.',
    description:
      'Un programme de révision construit à partir de tes disponibilités, de tes difficultés et des dates d’examen, qui se réorganise quand tes priorités changent.',
    tags: ['Disponibilités', 'Échéances', 'Séances suivies'],
    icon: CalendarCheck,
    tone: 'mint',
    visual: 'planning',
  },
  {
    id: 'cours',
    title: 'Cours & ressources',
    tagline: 'Tous tes supports au même endroit.',
    description:
      'Les cours PDF publiés par tes enseignants, rangés par matière et par chapitre. Une notification t’avertit dès qu’un nouveau support est disponible.',
    tags: ['PDF', 'Par chapitre', 'Notifications'],
    icon: BookOpen,
    tone: 'paper',
    visual: 'cours',
  },
  {
    id: 'qcm',
    title: 'Exercices & QCM',
    tagline: 'Teste tes connaissances à ton rythme.',
    description:
      'Des QCM générés à partir de tes cours, au niveau de difficulté de ton choix. Correction immédiate et explication de chaque erreur.',
    tags: ['3 niveaux', 'Correction auto', 'Explications'],
    icon: ListChecks,
    tone: 'coral',
    visual: 'qcm',
  },
  {
    id: 'progression',
    title: 'Progression',
    tagline: 'Mesure chaque amélioration.',
    description:
      'Suis l’évolution de tes résultats et ta maîtrise de chaque chapitre. Tes objectifs et tes séances terminées, en un coup d’œil.',
    tags: ['Courbes', 'Maîtrise', 'Objectifs'],
    icon: TrendingUp,
    tone: 'sun',
    visual: 'progression',
  },
]

// `illustration` correspond à une illustration de components/illustrations
export const steps = [
  {
    title: 'Tu consultes tes cours',
    text: 'Tes enseignants publient leurs cours et leurs évaluations. Tu retrouves tout, organisé par matière et par chapitre.',
    kicker: 'Centraliser',
    icon: BookOpen,
    illustration: 'book',
    tone: 'bg-sun',
  },
  {
    title: 'UniGuide analyse tes résultats',
    text: 'Notes, QCM, régularité : le diagnostic repère les matières et les notions qui demandent plus d’attention — et te dit quand les données ne suffisent pas encore.',
    kicker: 'Comprendre',
    icon: ScanSearch,
    illustration: 'laptop',
    tone: 'bg-mint',
  },
  {
    title: 'L’IA t’explique et t’entraîne',
    text: 'L’assistant reformule les passages difficiles à partir de tes cours, puis te propose des exercices adaptés à ton niveau.',
    kicker: 'Apprendre',
    icon: Lightbulb,
    illustration: 'bulb',
    tone: 'bg-coral',
  },
  {
    title: 'Tu progresses, semaine après semaine',
    text: 'Ton planning s’ajuste, ta progression s’affiche, tes efforts deviennent visibles. Tu avances avec un cap clair jusqu’aux examens.',
    kicker: 'Progresser',
    icon: TrendingUp,
    illustration: 'diploma',
    tone: 'bg-paper',
  },
]

export const pillars = [
  {
    title: 'Comprendre',
    text: 'Tes difficultés, identifiées à partir de tes vraies données académiques.',
    icon: Compass,
  },
  {
    title: 'Apprendre',
    text: 'Avec un assistant directement lié aux cours de ton établissement.',
    icon: Sprout,
  },
  {
    title: 'Progresser',
    text: 'Grâce à un programme de révision qui évolue avec toi.',
    icon: GraduationCap,
  },
]

export const audiences = [
  { label: 'Étudiants', text: 'apprennent, s’entraînent et suivent leur progression.' },
  { label: 'Enseignants', text: 'publient leurs cours, créent les évaluations et saisissent les notes.' },
  { label: 'Administrateurs', text: 'gèrent établissements, filières, matières et comptes.' },
]

export const projectInfo = [
  { label: 'Cadre', value: 'Projet de hackathon · 2026' },
  { label: 'Plateformes', value: 'Web & mobile' },
  { label: 'Technologies', value: 'React · Django REST · PostgreSQL' },
  { label: 'Intelligence', value: 'IA générative, RAG & Machine Learning' },
]
