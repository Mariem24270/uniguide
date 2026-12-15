import { CircleAlert } from 'lucide-react'

/** Message d'erreur général d'un formulaire. */
export default function FormAlert({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-lg bg-[#fbe9e5] px-3.5 py-2.5 text-[13px] font-medium text-danger ring-1 ring-inset ring-danger/20">
      <CircleAlert className="mt-px size-4 shrink-0" />
      {children}
    </p>
  )
}
