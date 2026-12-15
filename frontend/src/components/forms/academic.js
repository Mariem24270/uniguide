export const emptyAcademic = { institution: '', program: '', semester: '', level: '' }

/** Vérifie que tous les choix sont faits ; renvoie les erreurs par champ. */
export function validateAcademic(value) {
  const errors = {}
  if (!value.institution) errors.institution = 'Choisis ton établissement.'
  if (!value.program) errors.program = 'Choisis ta filière.'
  if (!value.level) errors.level = 'Choisis ton niveau.'
  if (!value.semester) errors.semester = 'Choisis ton semestre.'
  return errors
}
