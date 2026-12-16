import { MotionConfig } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import AuthProvider from './auth/AuthProvider'
import ConfirmProvider from './components/app/ConfirmProvider'
import Toaster from './components/app/Toaster'
import { GuestOnly, RequireAuth } from './auth/routes'
import RequireProfile from './components/student/RequireProfile'

// Chaque page est chargée à la demande : la page d'accueil reste légère.
const Home = lazy(() => import('./pages/Home'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const NotFound = lazy(() => import('./pages/NotFound'))
const AppLayout = lazy(() => import('./components/app/AppLayout'))
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'))
const CourseDetail = lazy(() => import('./pages/student/CourseDetail'))
const Grades = lazy(() => import('./pages/student/Grades'))
const Diagnosis = lazy(() => import('./pages/student/Diagnosis'))
const Assistant = lazy(() => import('./pages/student/Assistant'))
const Planning = lazy(() => import('./pages/student/Planning'))
const Progress = lazy(() => import('./pages/student/Progress'))
const QuizHome = lazy(() => import('./pages/quiz/QuizHome'))
const QuizPlayer = lazy(() => import('./pages/quiz/QuizPlayer'))
const Notifications = lazy(() => import('./pages/student/Notifications'))
const Profile = lazy(() => import('./pages/student/Profile'))
const RegisterInstitution = lazy(() => import('./pages/RegisterInstitution'))
const AcceptInvitation = lazy(() => import('./pages/AcceptInvitation'))
const TeacherDashboard = lazy(() => import('./pages/teacher/TeacherDashboard'))
const ClassesHome = lazy(() => import('./pages/classroom/ClassesHome'))
const ClassPage = lazy(() => import('./pages/classroom/ClassPage'))
const RedirectToClass = lazy(() => import('./pages/classroom/RedirectToClass'))
const TeacherCourse = lazy(() => import('./pages/teacher/TeacherCourse'))
const TeacherAssessment = lazy(() => import('./pages/teacher/TeacherAssessment'))
const InstitutionDashboard = lazy(() => import('./pages/institution/InstitutionDashboard'))
const InstitutionTeachers = lazy(() => import('./pages/institution/InstitutionTeachers'))
const InstitutionStructure = lazy(() => import('./pages/institution/InstitutionStructure'))
const InstitutionStudents = lazy(() => import('./pages/institution/InstitutionStudents'))
const PlatformDashboard = lazy(() => import('./pages/platform/PlatformDashboard'))
const PlatformInstitutions = lazy(() => import('./pages/platform/PlatformInstitutions'))
const PlatformUsers = lazy(() => import('./pages/platform/PlatformUsers'))

export default function App() {
  // reducedMotion="user" : respecte le réglage « réduire les animations » du système.
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <Toaster>
          <ConfirmProvider>
          <Suspense fallback={<div className="min-h-svh bg-forest-900" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/connexion" element={<GuestOnly><Login /></GuestOnly>} />
              <Route path="/inscription" element={<GuestOnly><Register /></GuestOnly>} />
              <Route path="/etablissement/inscription" element={<GuestOnly><RegisterInstitution /></GuestOnly>} />
              <Route path="/mot-de-passe-oublie" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
              <Route path="/nouveau-mot-de-passe" element={<ResetPassword />} />
              <Route path="/verification" element={<VerifyEmail />} />
              <Route path="/invitation/:token" element={<AcceptInvitation />} />

              <Route path="/etudiant" element={<RequireAuth roles={['student']}><AppLayout space="student" /></RequireAuth>}>
                <Route index element={<StudentDashboard />} />
                <Route path="classes" element={<RequireProfile title="Mes classes"><ClassesHome /></RequireProfile>} />
                <Route path="classes/:id" element={<RequireProfile title="Classe"><ClassPage /></RequireProfile>} />
                <Route path="cours" element={<Navigate to="/etudiant/classes" replace />} />
                <Route path="cours/:id" element={<CourseDetail />} />
                <Route path="notes" element={<Grades />} />
                <Route path="diagnostic" element={<Diagnosis />} />
                <Route path="qcm" element={<RequireProfile title="QCM"><QuizHome /></RequireProfile>} />
                <Route path="assistant" element={<RequireProfile title="Assistant IA"><Assistant /></RequireProfile>} />
                <Route path="planning" element={<RequireProfile title="Emploi du temps"><Planning /></RequireProfile>} />
                <Route path="progression" element={<RequireProfile title="Progression"><Progress /></RequireProfile>} />
                <Route path="qcm/:id" element={<RequireProfile title="QCM"><QuizPlayer /></RequireProfile>} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="profil" element={<Profile />} />
              </Route>

              <Route path="/enseignant" element={<RequireAuth roles={['teacher']}><AppLayout space="teacher" /></RequireAuth>}>
                <Route index element={<ClassesHome />} />
                <Route path="classes/:id" element={<ClassPage />} />
                <Route path="suivi" element={<TeacherDashboard />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="matieres" element={<Navigate to="/enseignant" replace />} />
                <Route path="matieres/:id" element={<RedirectToClass />} />
                <Route path="cours/:id" element={<TeacherCourse />} />
                <Route path="evaluations/:id" element={<TeacherAssessment />} />
                <Route path="profil" element={<Profile />} />
              </Route>

              <Route path="/etablissement" element={<RequireAuth roles={['admin']}><AppLayout space="institution" /></RequireAuth>}>
                <Route index element={<InstitutionDashboard />} />
                <Route path="enseignants" element={<InstitutionTeachers />} />
                <Route path="structure" element={<InstitutionStructure />} />
                <Route path="etudiants" element={<InstitutionStudents />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="profil" element={<Profile />} />
              </Route>

              <Route path="/plateforme" element={<RequireAuth roles={['superadmin']}><AppLayout space="platform" /></RequireAuth>}>
                <Route index element={<PlatformDashboard />} />
                <Route path="etablissements" element={<PlatformInstitutions />} />
                <Route path="utilisateurs" element={<PlatformUsers />} />
                <Route path="profil" element={<Profile />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </ConfirmProvider>
          </Toaster>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  )
}
