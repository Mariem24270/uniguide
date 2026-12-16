import { classTheme } from '../../lib/classTheme'

/** Pastille d'une matière : même couleur et même initiale que dans le menu latéral. */
export default function SubjectMark({ id, name, className = 'size-9 rounded-lg text-[14px]' }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-semibold text-white ${className}`}
      style={{ backgroundColor: classTheme(id).base }}
    >
      {name.trim()[0]?.toUpperCase()}
    </span>
  )
}
