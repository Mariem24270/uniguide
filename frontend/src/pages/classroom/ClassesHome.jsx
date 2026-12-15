import { Plus, School } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import ClassCard from '../../components/classroom/ClassCard'
import CreateClassDialog from '../../components/institution/CreateClassDialog'
import { EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/app/ui'

/** Accueil « Mes classes » : une carte par matière (enseignant : affectées ; étudiant : son semestre). */
export default function ClassesHome() {
  const { user } = useAuth()
  const { classes } = useOutletContext()
  const { data, error, loading, reload } = classes
  const teacher = user.role === 'teacher'
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const createButton = (
    <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
      <Plus className="size-4.5" /> Créer une classe
    </button>
  )

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader eyebrow={teacher ? 'Espace enseignant' : 'Espace étudiant'} title="Mes classes" actions={teacher ? createButton : null}>
        {teacher
          ? 'Créez vos classes ou retrouvez celles qui vous sont attribuées : annonces, cours, évaluations et notes.'
          : 'Retrouvez les annonces, les cours et vos notes de chaque matière de votre semestre.'}
      </PageHeader>

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-64" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data.classes.length === 0 ? (
        teacher ? (
          <EmptyState icon={School} title="Créez votre première classe" action={createButton}>
            <p>
              Une classe correspond à une matière d’un semestre : vous y publiez annonces, cours en PDF et évaluations, et les
              étudiants de ce semestre y ont accès automatiquement.
            </p>
            <p className="mt-2">L’administrateur de {user.institution?.name ?? 'votre établissement'} peut aussi vous en attribuer.</p>
          </EmptyState>
        ) : (
          <EmptyState
            icon={School}
            title="Aucune classe pour l’instant"
            action={
              <Link to="/etudiant/profil" className="btn-primary">
                Compléter mon profil
              </Link>
            }
          >
            Vérifiez que votre filière et votre semestre sont renseignés dans votre profil : vos classes correspondent aux matières de
            votre semestre.
          </EmptyState>
        )
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.classes.map((c) => (
            <li key={c.id}>
              <ClassCard cls={c} />
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <CreateClassDialog
          open
          asTeacher
          onClose={() => setCreating(false)}
          onCreated={(cls) => {
            reload()
            navigate(`/enseignant/classes/${cls.id}`)
          }}
        />
      )}
    </div>
  )
}
