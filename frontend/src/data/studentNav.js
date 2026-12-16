import {
  Bell,
  Bot,
  CalendarCheck,
  ClipboardList,
  Home,
  ListChecks,
  ScanSearch,
  School,
  TrendingUp,
  UserRound,
} from 'lucide-react'

// Navigation de l'espace étudiant. `ready: false` = page pas encore développée.
export const studentNav = [
  { label: 'Accueil', to: '/etudiant', icon: Home, ready: true, end: true },
  { label: 'Mes classes', to: '/etudiant/classes', icon: School, ready: true, end: true },
]

export const studentTools = [
  { label: 'Mes notes', to: '/etudiant/notes', icon: ClipboardList, ready: true },
  { label: 'Diagnostic', to: '/etudiant/diagnostic', icon: ScanSearch, ready: true },
  { label: 'Emploi du temps', to: '/etudiant/planning', icon: CalendarCheck, ready: true },
  { label: 'Assistant IA', to: '/etudiant/assistant', icon: Bot, ready: true },
  { label: 'QCM', to: '/etudiant/qcm', icon: ListChecks, ready: true },
  { label: 'Progression', to: '/etudiant/progression', icon: TrendingUp, ready: true },
]

export const accountNav = [
  { label: 'Notifications', to: '/etudiant/notifications', icon: Bell, ready: true },
  { label: 'Mon profil', to: '/etudiant/profil', icon: UserRound, ready: true },
]
