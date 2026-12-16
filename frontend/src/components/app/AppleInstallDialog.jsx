import { Plus, Share, Smartphone } from 'lucide-react'
import Button from './AppButton'
import Dialog from './Dialog'
import DialogFooter from './DialogFooter'

const steps = [
  { icon: Share, text: 'Dans Safari, appuie sur le bouton Partager.' },
  { icon: Plus, text: 'Choisis « Sur l’écran d’accueil ».' },
  { icon: Smartphone, text: 'Appuie sur « Ajouter » : l’icône UniGuide apparaît.' },
]

/** Sur iPhone et iPad, seul l'utilisateur peut ajouter le site à l'écran d'accueil. */
export default function AppleInstallDialog({ open, onClose }) {
  return (
    <Dialog open={open} onClose={onClose} icon={Smartphone} title="Installer UniGuide" size="max-w-md">
      <ol className="space-y-3">
        {steps.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-[14px] text-ink">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-sage text-sage-600">
              <Icon className="size-4" />
            </span>
            {text}
          </li>
        ))}
      </ol>
      <DialogFooter>
        <Button type="button" variant="dark" onClick={onClose}>
          Compris
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
