import {
  Bell,
  Building2,
  ChartColumn,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  Network,
  School,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import { accountNav as studentAccountNav, studentNav, studentTools } from './studentNav'

/**
 * Configuration des espaces connectés (même mise en page : AppLayout).
 * - nav : liens principaux ; classes : affiche la liste « Mes classes » ;
 * - tools : section secondaire ; account : notifications et profil.
 */
export const spaces = {
  student: {
    home: '/etudiant',
    label: 'Espace étudiant',
    nav: studentNav,
    classes: true,
    tools: { title: 'Mon suivi', items: studentTools },
    account: studentAccountNav,
  },
  teacher: {
    home: '/enseignant',
    label: 'Espace enseignant',
    nav: [
      { label: 'Mes classes', to: '/enseignant', icon: School, ready: true, end: true },
      { label: 'Suivi des classes', to: '/enseignant/suivi', icon: ChartColumn, ready: true },
      { label: 'QCM', to: '/enseignant/qcm', icon: ListChecks, ready: true },
    ],
    classes: true,
    account: [
      { label: 'Notifications', to: '/enseignant/notifications', icon: Bell, ready: true },
      { label: 'Mon profil', to: '/enseignant/profil', icon: UserRound, ready: true },
    ],
  },
  institution: {
    home: '/etablissement',
    label: 'Espace établissement',
    nav: [
      { label: 'Vue d’ensemble', to: '/etablissement', icon: LayoutDashboard, ready: true, end: true },
      { label: 'Enseignants', to: '/etablissement/enseignants', icon: Users, ready: true },
      { label: 'Filières et matières', to: '/etablissement/structure', icon: Network, ready: true },
      { label: 'Étudiants', to: '/etablissement/etudiants', icon: GraduationCap, ready: true },
    ],
    account: [
      { label: 'Notifications', to: '/etablissement/notifications', icon: Bell, ready: true },
      { label: 'Mon profil', to: '/etablissement/profil', icon: UserRound, ready: true },
    ],
  },
  platform: {
    home: '/plateforme',
    label: 'Super-administration',
    nav: [
      { label: 'Vue d’ensemble', to: '/plateforme', icon: ShieldCheck, ready: true, end: true },
      { label: 'Établissements', to: '/plateforme/etablissements', icon: Building2, ready: true },
      { label: 'Utilisateurs', to: '/plateforme/utilisateurs', icon: Users, ready: true },
    ],
    account: [{ label: 'Mon profil', to: '/plateforme/profil', icon: UserRound, ready: true }],
  },
}

export const notificationsLink = (config) => config.account.find((i) => i.to.endsWith('/notifications'))?.to
