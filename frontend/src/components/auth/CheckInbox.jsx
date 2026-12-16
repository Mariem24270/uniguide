import { CheckCircle2, MailCheck } from 'lucide-react'
import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import FormAlert from '../forms/FormAlert'

/**
 * « Regarde ta boîte mail » : après une inscription ou une demande de nouveau mot de passe.
 * `resendPath` est la route qui renvoie le même message.
 */
export default function CheckInbox({ email, resendPath, children }) {
  const [status, setStatus] = useState('idle') // idle | sending | sent
  const [error, setError] = useState('')

  const resend = async () => {
    setStatus('sending')
    setError('')
    try {
      await apiFetch(resendPath, { method: 'POST', body: { email }, auth: false })
      setStatus('sent')
    } catch (err) {
      setError(err.message)
      setStatus('idle')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4 rounded-2xl bg-sun/40 p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-forest-900 text-sun">
          <MailCheck className="size-5" />
        </span>
        <div className="min-w-0 text-sm leading-relaxed text-forest-900/80">
          <p className="break-words font-bold text-forest-900">{email}</p>
          <p className="mt-1">{children}</p>
        </div>
      </div>
      <FormAlert>{error}</FormAlert>
      <p className="text-center text-sm text-forest-900/60">
        {status === 'sent' ? (
          <span role="status" className="inline-flex items-center gap-2 font-bold text-forest-600">
            <CheckCircle2 className="size-4" /> Demande envoyée. Pense à regarder les courriers indésirables.
          </span>
        ) : (
          <>
            Rien reçu ?{' '}
            <button
              type="button"
              onClick={resend}
              disabled={status === 'sending'}
              className="font-bold text-forest-900 underline decoration-sun decoration-2 underline-offset-4 disabled:opacity-50"
            >
              Renvoyer le message
            </button>
          </>
        )}
      </p>
    </div>
  )
}
