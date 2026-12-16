/** Dates de calendrier au format « AAAA-MM-JJ », sans décalage de fuseau horaire. */
export const toIso = (date) => date.toLocaleDateString('sv-SE')
export const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (iso, n) => {
  const d = fromIso(iso)
  d.setDate(d.getDate() + n)
  return toIso(d)
}
/** Nombre de jours de `from` à `to` (négatif si `to` est passé). */
export const daysBetween = (from, to) => Math.round((fromIso(to) - fromIso(from)) / 86400000)
/** Lundi de la semaine contenant la date. */
export const weekStart = (iso) => addDays(iso, -((fromIso(iso).getDay() + 6) % 7))
