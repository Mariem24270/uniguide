import { motion } from 'framer-motion'
import { Building2, CheckCircle2, Clock, GraduationCap, Ban, UserCog, Users } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { Card, ErrorState, PageHeader, PageSkeleton } from '../../components/app/ui'
import InstitutionCard from '../../components/platform/InstitutionCard'
import { useApi } from '../../hooks/useApi'
import { easeOutExpo } from '../../lib/motion'

function Tile({ icon: Icon, label, value, tone = 'bg-white', to, i }) {
  return (
    <motion.li initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.5, ease: easeOutExpo }}>
      <Link to={to} className={`flex items-center gap-4 rounded-xl p-5 ring-1 ring-line transition hover:shadow-md ${tone}`}>
        <span className="grid size-11 place-items-center rounded-xl bg-sage text-sage-600">
          <Icon className="size-5" />
        </span>
        <span>
          <span className="block tabular text-3xl font-medium leading-none">{value}</span>
          <span className="text-sm font-semibold text-muted">{label}</span>
        </span>
      </Link>
    </motion.li>
  )
}

export default function PlatformDashboard() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useApi('/superadmin/overview/')

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow="Super-administration" title={`Bonjour${user.first_name ? `, ${user.first_name}` : ''}.`}>
        Vous validez les établissements qui rejoignent UniGuide et gardez la main sur tous les comptes.
      </PageHeader>

      {loading ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Tile i={0} icon={Clock} label="établissements en attente" value={data.institutions.pending} tone={data.institutions.pending ? 'bg-sun/50' : 'bg-white'} to="/plateforme/etablissements?statut=pending" />
            <Tile i={1} icon={CheckCircle2} label="établissements actifs" value={data.institutions.active} to="/plateforme/etablissements?statut=active" />
            <Tile i={2} icon={Ban} label="établissements suspendus" value={data.institutions.suspended} to="/plateforme/etablissements?statut=suspended" />
            <Tile i={3} icon={GraduationCap} label="étudiants" value={data.users.student} to="/plateforme/utilisateurs?role=student" />
            <Tile i={4} icon={Users} label="enseignants" value={data.users.teacher} to="/plateforme/utilisateurs?role=teacher" />
            <Tile i={5} icon={UserCog} label="administrateurs d’établissement" value={data.users.admin} to="/plateforme/utilisateurs?role=admin" />
          </ul>

          <section className="space-y-3">
            <h2 className="font-display text-xl font-bold">À valider</h2>
            {data.pending.length === 0 ? (
              <Card>
                <p className="flex items-center gap-2 text-sm text-muted">
                  <CheckCircle2 className="size-4 text-forest-500" /> Aucun établissement en attente.
                </p>
              </Card>
            ) : (
              <ul className="space-y-3">
                {data.pending.map((inst) => (
                  <InstitutionCard key={inst.id} institution={inst} onChanged={reload} />
                ))}
              </ul>
            )}
            <p className="flex items-center gap-2 text-xs text-muted">
              <Building2 className="size-3.5" /> Avant de valider, vérifiez qu’il s’agit bien d’un établissement
              d’enseignement supérieur (site officiel, adresse e-mail professionnelle).
            </p>
          </section>
        </>
      ) : null}
    </div>
  )
}
