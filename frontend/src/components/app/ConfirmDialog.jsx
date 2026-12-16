import { CircleHelp, LoaderCircle, Trash2 } from 'lucide-react'
import Dialog from './Dialog'
import DialogFooter from './DialogFooter'

/**
 * Demande de confirmation avant une action importante.
 * - `item` : l'objet concerné, montré tel quel ({ title, meta }) ;
 * - `details` : ce qui va réellement se passer, une conséquence par ligne.
 * Le focus part toujours sur « Annuler » : la touche Entrée ne supprime rien par accident.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  item,
  details,
  icon,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  danger = false,
  busy = false,
}) {
  const lines = details?.filter(Boolean) ?? []
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      icon={icon ?? (danger ? Trash2 : CircleHelp)}
      tone={danger ? 'danger' : 'brand'}
      role="alertdialog"
      size="sm:max-w-[27rem]"
    >
      {item && (
        <div className={`mb-4 border-l-[3px] py-0.5 pl-3.5 ${danger ? 'border-danger' : 'border-brand'}`}>
          <p className="break-words text-[15px] font-medium leading-snug text-ink">{item.title}</p>
          {item.meta && <p className="mt-0.5 text-[13px] text-muted">{item.meta}</p>}
        </div>
      )}
      {children && <div className="text-[14px] leading-relaxed text-muted">{children}</div>}
      {lines.length > 0 && (
        <ul className="mt-3 space-y-2 text-[14px] leading-snug text-ink">
          {lines.map((line) => (
            <li key={line} className="flex gap-2.5">
              <span aria-hidden="true" className={`mt-[7px] size-1.5 shrink-0 rounded-full ${danger ? 'bg-danger' : 'bg-sage-600'}`} />
              {line}
            </li>
          ))}
        </ul>
      )}
      <DialogFooter>
        <button type="button" onClick={onClose} data-autofocus className="btn-secondary">
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={danger ? 'btn-danger' : 'btn-primary'}>
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {confirmLabel}
        </button>
      </DialogFooter>
    </Dialog>
  )
}
