import { avatarColor, userInitials } from '../../lib/classTheme'

const sizes = {
  xs: 'size-7 text-[0.65rem]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
}

/** Pastille ronde aux initiales, colorée de façon stable selon la personne. */
export default function Avatar({ user, size = 'md', className = '' }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-display font-extrabold text-white ${sizes[size]} ${className}`}
      style={{ backgroundColor: avatarColor(user?.id) }}
    >
      {userInitials(user)}
    </span>
  )
}
