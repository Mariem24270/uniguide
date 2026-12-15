import Dialog from './Dialog'

/** Demande de confirmation avant une action importante (déconnexion, suppression…). */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  children,
  confirmLabel = 'Confirmer',
  danger = false,
  busy = false,
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} size="max-w-md">
      {children && <div className="text-[13.5px] leading-relaxed text-muted">{children}</div>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn-secondary">
          Annuler
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          autoFocus
          className={danger ? 'btn-danger' : 'btn-primary'}
        >
          {busy ? 'Patientez…' : confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
