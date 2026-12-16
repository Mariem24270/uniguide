/** '18:30' ↔ 1110 minutes depuis minuit. */
export const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}
export const toTime = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** '18:00' → « 18 h », '18:30' → « 18 h 30 » */
export const sayTime = (time) => {
  const [h, m] = time.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const dayLabel = (iso, today) => (iso === today ? 'aujourd’hui' : weekday.format(new Date(`${iso}T12:00:00`)))

export const sessionTitle = (s) => s.chapter?.title ?? s.course?.title ?? s.subject.name
