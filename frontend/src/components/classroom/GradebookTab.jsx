import { Check, ClipboardList, Info, LoaderCircle, PencilLine, Plus, ScanSearch, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useApi } from '../../hooks/useApi'
import { apiFetch } from '../../lib/api'
import { formatNumber, formatShortDate } from '../../lib/format'
import { useToast } from '../../lib/toast'
import Avatar from '../app/Avatar'
import Button from '../app/AppButton'
import { EmptyState, ErrorState, Skeleton, StatusBadge, TrendIcon } from '../app/ui'
import AssessmentDialog from '../teacher/AssessmentDialog'

const scoreColor = (score, max) => {
  const v = (score / max) * 20
  return v < 10 ? 'text-danger' : v < 12 ? 'text-[#9a7b12]' : 'text-ink'
}

function TeacherBook({ cls, data, reload }) {
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({})
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [dialog, setDialog] = useState(false)
  const s = data.summary
  const cellKey = (st, a) => `${st}:${a}`

  // Modifications réelles : valeur saisie différente de la note enregistrée.
  const changes = Object.entries(draft).filter(([key, raw]) => {
    if (raw === '') return false
    const saved = data.grades[key]
    return saved == null || Number(raw) !== saved
  })
  const invalid = (key, raw) => {
    if (raw === '' || raw == null) return null
    const a = data.assessments.find((x) => String(x.id) === key.split(':')[1])
    const v = Number(raw)
    if (Number.isNaN(v) || v < 0) return 'Note invalide'
    if (a && v > a.max_score) return `Maximum ${formatNumber(a.max_score)}`
    return null
  }
  const hasInvalid = changes.some(([key, raw]) => invalid(key, raw))

  const cancel = () => {
    setDraft({})
    setErrors({})
    setEditing(false)
  }

  const save = async () => {
    setSaving(true)
    setErrors({})
    const byAssessment = {}
    for (const [key, raw] of changes) {
      const [student, assessment] = key.split(':')
      ;(byAssessment[assessment] ??= []).push({ student: Number(student), score: Number(raw) })
    }
    let saved = 0
    const failed = {}
    for (const [assessment, grades] of Object.entries(byAssessment)) {
      try {
        const res = await apiFetch(`/teacher/assessments/${assessment}/grades/`, { method: 'POST', body: { grades } })
        saved += res.saved
      } catch (err) {
        const perStudent = err.data?.errors ?? {}
        for (const g of grades) failed[cellKey(g.student, assessment)] = perStudent[g.student] ?? err.message
      }
    }
    setSaving(false)
    if (Object.keys(failed).length) {
      setErrors(failed)
      toast({ title: 'Certaines notes n’ont pas été enregistrées', description: 'Les cases en rouge sont à corriger.', tone: 'error' })
      setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => failed[k])))
    } else {
      toast({ title: `${saved} note(s) enregistrée(s)`, description: 'Les étudiants concernés sont notifiés.', tone: 'success' })
      setDraft({})
      setEditing(false)
    }
    reload()
  }

  // Entrée : passe à l'étudiant suivant dans la même colonne (saisie rapide d'une copie à l'autre).
  const onKeyDown = (e, row, col) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const next = document.querySelector(`[data-cell="${row + 1}:${col}"]`)
    next?.focus()
    next?.select()
  }

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <dl className="flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
        {[
          ['Étudiants', s.students],
          ['Moyenne de classe', s.class_average != null ? `${formatNumber(s.class_average)}/20` : '—'],
          ['En difficulté', s.at_risk],
          ['À surveiller', s.watch],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-1.5">
            <dt className="text-muted">{k}</dt>
            <dd className="tabular font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" icon={Plus} onClick={() => setDialog(true)}>
          Nouvelle évaluation
        </Button>
        {data.assessments.length > 0 && data.students.length > 0 && !editing && (
          <Button size="sm" icon={PencilLine} onClick={() => setEditing(true)}>
            Saisir les notes
          </Button>
        )}
      </div>
    </div>
  )

  const assessmentDialog = dialog && (
    <AssessmentDialog
      open
      onClose={() => setDialog(false)}
      subject={cls}
      chapters={data.chapters ?? []}
      onSaved={() => {
        setDialog(false)
        toast({ title: 'Évaluation créée', description: 'Les étudiants de la classe sont prévenus.', tone: 'success' })
        reload()
        setEditing(true)
      }}
    />
  )

  if (data.students.length === 0) {
    return (
      <div className="space-y-4">
        {toolbar}
        <EmptyState icon={Users} title="Aucun étudiant dans cette classe pour l’instant">
          Les étudiants inscrits au semestre {cls.semester} apparaissent ici dès que l’établissement a validé leur
          inscription.
        </EmptyState>
        {assessmentDialog}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {toolbar}
      {data.assessments.length === 0 && (
        <p className="flex items-center gap-2 rounded-lg bg-honey/40 px-3 py-2.5 text-[13px] text-ink">
          <Info className="size-4 shrink-0 text-honey-600" />
          Créez d’abord une évaluation (devoir, contrôle, examen…) : une colonne apparaîtra pour noter chaque étudiant.
        </p>
      )}
      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
        <table className="w-full min-w-max border-collapse text-[13.5px]">
          <caption className="sr-only">Carnet de notes de {cls.name}</caption>
          <thead>
            <tr className="bg-canvas">
              <th scope="col" className="sticky left-0 z-10 min-w-60 border-b border-r border-line bg-canvas px-4 py-3 text-left text-[12.5px] font-medium text-muted">
                Étudiant ({data.students.length})
              </th>
              <th scope="col" className="border-b border-r border-line px-4 py-3 text-left text-[12.5px] font-medium text-muted">Moyenne</th>
              {data.assessments.map((a) => (
                <th key={a.id} scope="col" className="w-32 border-b border-r border-line px-3 py-2 text-left align-bottom font-normal">
                  <span className="block text-[11.5px] text-subtle">{formatShortDate(a.date)}</span>
                  <Link to={`/enseignant/evaluations/${a.id}`} className="line-clamp-2 text-[13px] font-medium text-ink hover:underline">
                    {a.title}
                  </Link>
                  <span className="block text-[11.5px] text-subtle">sur {formatNumber(a.max_score)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.students.map((st, row) => (
              <tr key={st.id} className="hover:bg-canvas/60">
                <th scope="row" className="sticky left-0 z-10 border-b border-r border-line bg-white px-4 py-2 text-left font-normal">
                  <span className="flex items-center gap-3">
                    <Avatar user={{ id: st.id, first_name: st.first_name, last_name: st.last_name, email: st.email }} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-ink">{st.last_name} {st.first_name}</span>
                      <span className="block truncate text-[12px] text-subtle">{st.matricule || st.email}</span>
                    </span>
                  </span>
                </th>
                <td className="border-b border-r border-line px-4 py-2">
                  <span className="flex items-center gap-2">
                    <span className="tabular font-medium">{formatNumber(st.average)}</span>
                    <TrendIcon trend={st.trend} />
                    <StatusBadge status={st.status} />
                  </span>
                </td>
                {data.assessments.map((a, col) => {
                  const key = cellKey(st.id, a.id)
                  const saved = data.grades[key]
                  if (!editing) {
                    return (
                      <td key={a.id} className="border-b border-r border-line px-3 py-2">
                        {saved == null ? (
                          <span className="text-subtle">—</span>
                        ) : (
                          <span className={`tabular font-medium ${scoreColor(saved, a.max_score)}`}>{formatNumber(saved)}</span>
                        )}
                      </td>
                    )
                  }
                  const raw = draft[key] ?? (saved == null ? '' : String(saved))
                  const changed = key in draft && draft[key] !== '' && Number(draft[key]) !== saved
                  const problem = errors[key] ?? invalid(key, draft[key])
                  return (
                    <td key={a.id} className="border-b border-r border-line px-1.5 py-1">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.25"
                        min="0"
                        max={a.max_score}
                        value={raw}
                        data-cell={`${row}:${col}`}
                        onKeyDown={(e) => onKeyDown(e, row, col)}
                        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                        aria-label={`${a.title} — ${st.first_name} ${st.last_name}`}
                        aria-invalid={Boolean(problem)}
                        title={problem ?? (saved != null && raw === '' ? 'Une note enregistrée ne peut pas être effacée' : undefined)}
                        placeholder="—"
                        className={`tabular h-9 w-24 rounded-md px-2.5 text-[13.5px] outline-none ring-1 transition focus:ring-2 ${
                          problem
                            ? 'bg-rose ring-danger/50 focus:ring-danger/40'
                            : changed
                              ? 'bg-honey/45 ring-honey-600/40 focus:ring-brand/30'
                              : 'bg-white ring-line focus:ring-brand/30'
                        }`}
                      />
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing ? (
        <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3 text-white shadow-pop">
          <p className="text-[13px]">
            {changes.length === 0
              ? 'Tapez une note dans chaque case. Entrée = étudiant suivant.'
              : `${changes.length} note(s) à enregistrer${hasInvalid ? ' — corrigez les cases en rouge' : ''}`}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={cancel} className="rounded-lg px-3 py-1.5 text-[13px] text-white/80 hover:bg-white/10 hover:text-white">
              Annuler
            </button>
            <button
              type="button"
              onClick={save}
              disabled={!changes.length || hasInvalid || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink disabled:opacity-50"
            >
              {saving ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
              Enregistrer
            </button>
          </div>
        </div>
      ) : (
        <p className="text-[12.5px] text-muted">
          Cliquez sur « Saisir les notes » pour noter directement dans le tableau. Chaque note est historisée et l’étudiant
          est notifié.
        </p>
      )}
      {assessmentDialog}
    </div>
  )
}

function StudentBook({ data }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl bg-white p-5 ring-1 ring-line">
        <div className="flex-1">
          <p className="text-xs font-semibold text-muted">Ma moyenne dans cette matière</p>
          <p className="font-display text-3xl font-bold">
            {formatNumber(data.average)}
            <span className="text-base font-medium text-subtle">/20</span>
          </p>
        </div>
        {data.status && <StatusBadge status={data.status} />}
        <Link to="/etudiant/diagnostic" className="btn-outline">
          <ScanSearch className="size-4" /> Mon diagnostic
        </Link>
      </div>
      {data.assessments.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Aucune évaluation pour l’instant" />
      ) : (
        <ul className="divide-y divide-line rounded-xl bg-white ring-1 ring-line">
          {data.assessments.map((a) => {
            const v = data.grades[a.id]
            return (
              <li key={a.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{a.title}</p>
                  <p className="text-xs text-muted">{a.kind} · {formatShortDate(a.date)}</p>
                </div>
                {v == null ? (
                  <span className="text-sm text-subtle">Non notée</span>
                ) : (
                  <span className={`font-display text-lg font-bold ${scoreColor(v, a.max_score)}`}>
                    {formatNumber(v)}
                    <span className="text-xs font-medium text-subtle">/{formatNumber(a.max_score)}</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-xs text-muted">Vous seul voyez vos notes.</p>
    </div>
  )
}

export default function GradebookTab({ cls }) {
  const { data, error, loading, reload } = useApi(`/classes/${cls.id}/gradebook/`)
  if (loading && !data) return <Skeleton className="h-72" />
  if (error) return <ErrorState error={error} onRetry={reload} />
  return data.role === 'teacher' ? <TeacherBook cls={cls} data={data} reload={reload} /> : <StudentBook data={data} />
}
