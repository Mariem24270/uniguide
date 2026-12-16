import { ArrowLeft, History, Pencil, Save, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import Dialog from '../../components/app/Dialog'
import { EmptyState, ErrorState, PageSkeleton } from '../../components/app/ui'
import FormAlert from '../../components/forms/FormAlert'
import AssessmentDialog from '../../components/teacher/AssessmentDialog'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatDate, formatNumber, formatRelative } from '../../lib/format'

const toInput = (score) => (score == null ? '' : String(score).replace('.', ','))
const parse = (text) => {
  const t = text.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

function HistoryDialog({ assessmentId, onClose }) {
  const { data, error, loading } = useApi(assessmentId ? `/teacher/assessments/${assessmentId}/history/` : null)
  return (
    <Dialog open={Boolean(assessmentId)} onClose={onClose} icon={History} title="Historique des notes" description="Chaque saisie et chaque modification est tracée." size="sm:max-w-xl">
      {loading ? (
        <p className="text-sm">Chargement…</p>
      ) : error ? (
        <FormAlert>{error.message}</FormAlert>
      ) : data?.length ? (
        <ul className="-my-2 divide-y divide-line">
          {data.map((h, i) => (
            <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-[14px]">
              <p>
                <span className="block font-medium text-ink">{h.student}</span>
                <span className="text-[13px] text-muted">
                  {h.old_score == null ? 'Note saisie : ' : `Note modifiée : ${formatNumber(h.old_score)} → `}
                  <span className="tabular font-medium text-ink">{formatNumber(h.new_score)}</span>
                </span>
              </p>
              <p className="shrink-0 text-right text-[12.5px] text-subtle">
                {h.modified_by ?? 'Inconnu'} · {formatRelative(h.modified_at)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Aucune note saisie pour l’instant.</p>
      )}
    </Dialog>
  )
}

function GradeSheet({ data, onSaved, notice, setNotice }) {
  const { assessment, rows } = data
  const max = assessment.max_score
  // Valeurs saisies, indexées par étudiant ; initialisées avec les notes existantes.
  const [values, setValues] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.student, { score: toInput(r.score), comment: r.comment }])),
  )
  const [serverErrors, setServerErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const original = useMemo(() => Object.fromEntries(rows.map((r) => [r.student, r])), [rows])

  const rowState = (r) => {
    const v = values[r.student]
    const n = parse(v.score)
    let error = serverErrors[r.student]
    if (Number.isNaN(n)) error = 'Nombre invalide'
    else if (n != null && (n < 0 || n > max)) error = `Entre 0 et ${formatNumber(max)}`
    else if (n == null && r.score != null) error = 'Une note officielle ne peut pas être effacée'
    const changed = n !== (r.score ?? null) || (v.comment ?? '') !== (r.comment ?? '')
    return { n, error, changed: changed && !(n == null && r.score == null) }
  }

  const states = rows.map((r) => [r, rowState(r)])
  const dirty = states.filter(([, s]) => s.changed)
  const invalid = states.filter(([, s]) => s.error && s.changed)
  const entered = states.map(([, s]) => s.n).filter((n) => n != null && !Number.isNaN(n))
  const avg20 = entered.length ? (entered.reduce((a, b) => a + b, 0) / entered.length / max) * 20 : null

  const set = (student, field, value) => {
    setValues((v) => ({ ...v, [student]: { ...v[student], [field]: value } }))
    setServerErrors((e) => ({ ...e, [student]: undefined }))
    setNotice('')
  }

  const save = async () => {
    if (invalid.length || !dirty.length) return
    setSaving(true)
    setFormError('')
    try {
      const res = await apiFetch(`/teacher/assessments/${assessment.id}/grades/`, {
        method: 'POST',
        body: {
          grades: dirty.map(([r, s]) => ({ student: r.student, score: s.n, comment: values[r.student].comment ?? '' })),
        },
      })
      setNotice(`${res.saved} note${res.saved > 1 ? 's' : ''} enregistrée${res.saved > 1 ? 's' : ''}. Les étudiants ont été notifiés.`)
      onSaved(res)
    } catch (err) {
      setServerErrors(err.data?.errors ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <FormAlert>{formError}</FormAlert>
      {notice && (
        <p role="status" className="rounded-xl bg-mint/50 px-4 py-3 text-sm font-semibold">
          {notice}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[44rem] text-sm">
          <caption className="sr-only">Notes de {assessment.title}</caption>
          <thead>
            <tr className="border-b-2 border-line text-left text-xs font-bold uppercase tracking-wider text-subtle">
              <th scope="col" className="px-5 py-3">Étudiant</th>
              <th scope="col" className="w-40 px-3 py-3">Note /{formatNumber(max)}</th>
              <th scope="col" className="px-3 py-3">Commentaire (visible par l’étudiant)</th>
              <th scope="col" className="w-28 px-5 py-3">État</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {states.map(([r, s]) => (
              <tr key={r.student} className={s.changed ? 'bg-sun/15' : ''}>
                <td className="px-5 py-2.5">
                  <p className="font-bold">
                    {r.last_name} {r.first_name}
                  </p>
                  {r.matricule && <p className="text-xs text-subtle">{r.matricule}</p>}
                </td>
                <td className="px-3 py-2.5">
                  <input
                    inputMode="decimal"
                    aria-label={`Note de ${r.first_name} ${r.last_name}`}
                    aria-invalid={Boolean(s.error) || undefined}
                    value={values[r.student].score}
                    onChange={(e) => set(r.student, 'score', e.target.value)}
                    placeholder="—"
                    className={`w-24 rounded-xl bg-cream px-3 py-2 text-center font-display font-bold outline-none ring-2 focus:ring-forest-900 ${
                      s.error ? 'ring-danger' : 'ring-line'
                    }`}
                  />
                  {s.error && <p className="mt-1 text-xs font-semibold text-danger">{s.error}</p>}
                </td>
                <td className="px-3 py-2.5">
                  <input
                    aria-label={`Commentaire pour ${r.first_name} ${r.last_name}`}
                    value={values[r.student].comment}
                    onChange={(e) => set(r.student, 'comment', e.target.value)}
                    maxLength={500}
                    className="w-full rounded-xl bg-cream px-3 py-2 outline-none ring-1 ring-line focus:ring-forest-900"
                  />
                </td>
                <td className="px-5 py-2.5 text-xs font-bold">
                  {s.changed ? (
                    <span className="text-sun-600">Modifiée</span>
                  ) : original[r.student].score != null ? (
                    <span className="text-forest-500">{original[r.student].modified ? 'Corrigée' : 'Enregistrée'}</span>
                  ) : (
                    <span className="text-subtle">À saisir</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Barre d'enregistrement */}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-4 rounded-xl bg-forest-900 px-5 py-3 text-cream shadow-[0_12px_30px_-10px_rgb(6_19_13/0.6)]">
        <p className="flex-1 text-sm">
          {entered.length}/{rows.length} notes
          {avg20 != null && <> · moyenne {formatNumber(Math.round(avg20 * 100) / 100)}/20</>}
          {dirty.length > 0 && <span className="text-sun"> · {dirty.length} modification{dirty.length > 1 ? 's' : ''} non enregistrée{dirty.length > 1 ? 's' : ''}</span>}
        </p>
        <button
          type="button"
          onClick={save}
          disabled={saving || !dirty.length || invalid.length > 0}
          className="inline-flex items-center gap-2 rounded-full bg-sun px-5 py-2.5 text-sm font-bold text-forest-900 disabled:opacity-50"
        >
          <Save className="size-4" /> {saving ? 'Enregistrement…' : 'Enregistrer les notes'}
        </button>
      </div>
    </div>
  )
}

export default function TeacherAssessment() {
  const { id } = useParams()
  const { data, error, loading, reload } = useApi(`/teacher/assessments/${id}/grades/`)
  const subjectApi = useApi(data ? `/teacher/subjects/${data.subject.id}/` : null)
  const [editOpen, setEditOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [notice, setNotice] = useState('')

  const a = data?.assessment

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link
        to={data ? `/enseignant/classes/${data.subject.id}?onglet=travaux` : '/enseignant'}
        className="inline-flex items-center gap-2 text-sm font-bold text-forest-600 hover:text-forest-900"
      >
        <ArrowLeft className="size-4" /> {data?.subject.name ?? 'Mes classes'}
      </Link>

      {loading && !data ? (
        <PageSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          <header className="flex flex-wrap items-start gap-4 rounded-xl bg-brand p-6 text-white sm:p-7">
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium uppercase tracking-wider text-sun">
                {data.subject.name} · {data.subject.program} {data.subject.semester}
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">{a.title}</h1>
              <p className="mt-2 text-sm text-cream/65">
                {a.kind_label} du {formatDate(a.assessment_date, true)} · noté sur {formatNumber(a.max_score)} · poids ×
                {formatNumber(a.weight)}
                {a.chapter_title && ` · ${a.chapter_title}`}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setHistoryOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-cream/10 px-4 py-2 text-sm font-bold ring-2 ring-cream/20">
                <History className="size-4" /> Historique
              </button>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                disabled={!subjectApi.data}
                className="inline-flex items-center gap-2 rounded-full bg-sun px-4 py-2 text-sm font-bold text-forest-900 disabled:opacity-50"
              >
                <Pencil className="size-4" /> Modifier
              </button>
            </div>
          </header>

          {data.rows.length === 0 ? (
            <EmptyState icon={Users} title="Aucun étudiant inscrit dans ce semestre">
              Les étudiants apparaîtront ici dès leur inscription.
            </EmptyState>
          ) : (
            // La feuille est réinitialisée quand les notes enregistrées changent (après sauvegarde).
            <GradeSheet
              key={JSON.stringify(data.rows.map((r) => [r.student, r.score, r.comment]))}
              data={data}
              onSaved={reload}
              notice={notice}
              setNotice={setNotice}
            />
          )}

          {editOpen && subjectApi.data && (
            <AssessmentDialog
              open
              onClose={() => setEditOpen(false)}
              subject={subjectApi.data}
              chapters={subjectApi.data.chapters}
              assessment={a}
              onSaved={reload}
            />
          )}
          <HistoryDialog assessmentId={historyOpen ? a.id : null} onClose={() => setHistoryOpen(false)} />
        </>
      ) : null}
    </div>
  )
}
