import { useAuth } from '../../auth/useAuth'
import { PageHeader } from '../../components/app/ui'
import PendingNotice from './PendingNotice'

export default function RequireActiveInstitution({ eyebrow, title, children }) {
  const { user } = useAuth()
  if (user.institution?.status === 'active') return children
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader eyebrow={eyebrow} title={title} />
      <PendingNotice institution={user.institution} />
    </div>
  )
}
