import { levels } from '../../data/levels'
import { useAcademicStructure } from '../../hooks/useAcademicStructure'
import FormAlert from './FormAlert'
import SelectField from './SelectField'

/**
 * Établissement → filière → niveau → semestre.
 * `value` contient des identifiants sous forme de chaînes ; changer un choix
 * réinitialise les choix qui en dépendent.
 */
export default function AcademicFields({ value, onChange, errors = {}, disabled }) {
  const { data: institutions, error, loading } = useAcademicStructure()

  if (error) return <FormAlert>Impossible de charger les établissements. {error.message}</FormAlert>

  const institution = institutions?.find((i) => String(i.id) === value.institution)
  const program = institution?.programs.find((p) => String(p.id) === value.program)

  const set = (patch) => onChange({ ...value, ...patch })

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        className="sm:col-span-2"
        label="Établissement"
        placeholder={loading ? 'Chargement…' : 'Choisis ton établissement'}
        options={(institutions ?? []).map((i) => ({ value: String(i.id), label: i.name }))}
        value={value.institution}
        onChange={(e) => set({ institution: e.target.value, program: '', semester: '' })}
        error={errors.institution}
        disabled={disabled || loading}
        required
      />
      <SelectField
        className="sm:col-span-2"
        label="Filière"
        placeholder={institution ? 'Choisis ta filière' : 'Choisis d’abord un établissement'}
        options={(institution?.programs ?? []).map((p) => ({ value: String(p.id), label: p.name }))}
        value={value.program}
        onChange={(e) => set({ program: e.target.value, semester: '' })}
        error={errors.program}
        disabled={disabled || !institution}
        required
      />
      <SelectField
        label="Niveau"
        placeholder="Niveau"
        options={levels}
        value={value.level}
        onChange={(e) => set({ level: e.target.value })}
        error={errors.level}
        disabled={disabled}
        required
      />
      <SelectField
        label="Semestre"
        placeholder={program ? 'Semestre' : 'Choisis ta filière'}
        options={(program?.semesters ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
        value={value.semester}
        onChange={(e) => set({ semester: e.target.value })}
        error={errors.semester}
        disabled={disabled || !program}
        required
      />
    </div>
  )
}
