import { motion } from 'framer-motion'
import {
  Bot,
  Check,
  CalendarClock,
  FileText,
  Lightbulb,
  SendHorizontal,
  TriangleAlert,
  TrendingUp,
} from 'lucide-react'
import { easeOutExpo } from '../../lib/motion'

/*
  Mini-maquettes animées affichées dans le panneau des fonctionnalités.
  Les données sont des exemples illustratifs (aucun backend pour le moment).
*/

const pop = (delay = 0) => ({
  initial: { opacity: 0, y: 14, scale: 0.97 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { duration: 0.6, ease: easeOutExpo, delay },
})

/* 1. Assistant IA ---------------------------------------------------- */
function AssistantVisual() {
  return (
    <div className="flex h-full flex-col gap-3">
      <motion.p
        {...pop(0.1)}
        className="max-w-[80%] self-end rounded-3xl rounded-br-md bg-forest-900 px-4 py-3 text-sm text-cream"
      >
        Je ne comprends pas l’intégration par parties…
      </motion.p>

      <motion.div {...pop(0.45)} className="flex max-w-[92%] items-start gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-forest-900 text-sun">
          <Bot className="size-4.5" />
        </span>
        <div className="rounded-3xl rounded-tl-md bg-paper px-4 py-3 text-sm leading-relaxed ring-2 ring-forest-900">
          Pense à la dérivée d’un produit, lue à l’envers :
          <span className="my-2 block rounded-xl bg-forest-900/[0.06] px-3 py-2 text-center font-serif text-lg italic">
            ∫ u·v′ = u·v − ∫ u′·v
          </span>
          Choisis pour <em>u</em> la fonction qui se simplifie quand on la dérive.
          <span className="mt-3 flex w-fit items-center gap-1.5 rounded-full bg-forest-900 px-3 py-1 text-xs font-semibold text-cream">
            <FileText className="size-3.5 text-sun" />
            Source : Analyse 2 · Chapitre 4 · p. 12
          </span>
        </div>
      </motion.div>

      <motion.div
        {...pop(0.8)}
        className="mt-auto flex items-center gap-2 rounded-full bg-paper py-1.5 pl-4 pr-1.5 text-sm text-forest-900/50 ring-2 ring-forest-900"
      >
        Pose ta question sur tes cours…
        <span className="ml-auto grid size-8 place-items-center rounded-full bg-forest-900 text-sun">
          <SendHorizontal className="size-4" />
        </span>
      </motion.div>
    </div>
  )
}

/* 2. Diagnostic ------------------------------------------------------ */
const subjects = [
  { name: 'Algèbre linéaire', score: 82 },
  { name: 'Programmation', score: 74 },
  { name: 'Physique', score: 58 },
  { name: 'Probabilités', score: 41, priority: true },
]

function DiagnosticVisual() {
  return (
    <div className="flex h-full flex-col gap-4">
      <ul className="space-y-4">
        {subjects.map((s, i) => (
          <li key={s.name}>
            <div className="mb-1.5 flex items-center justify-between text-sm font-semibold">
              <span className="flex items-center gap-2">
                {s.name}
                {s.priority && (
                  <span className="rounded-full bg-coral px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider">
                    Priorité
                  </span>
                )}
              </span>
              <span className="tabular-nums text-forest-900/60">{s.score}%</span>
            </div>
            <div className="h-3.5 overflow-hidden rounded-full bg-forest-900/10">
              <motion.div
                className={`h-full rounded-full ${s.priority ? 'bg-coral ring-2 ring-inset ring-forest-900' : 'bg-forest-900'}`}
                initial={{ width: 0 }}
                animate={{ width: `${s.score}%` }}
                transition={{ duration: 1, ease: easeOutExpo, delay: 0.15 + i * 0.1 }}
              />
            </div>
          </li>
        ))}
      </ul>
      <motion.div
        {...pop(0.7)}
        className="mt-auto flex gap-3 rounded-2xl bg-forest-900 p-4 text-sm text-cream"
      >
        <TriangleAlert className="size-5 shrink-0 text-sun" />
        <p>
          <strong className="font-semibold text-sun">À travailler en priorité :</strong> Probabilités,
          chapitre 2 (lois discrètes). 2 exercices conseillés cette semaine.
        </p>
      </motion.div>
    </div>
  )
}

/* 3. Planning -------------------------------------------------------- */
const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven']
const sessions = [
  { day: 1, row: 1, span: 2, label: 'Probas · Ch. 2', style: 'bg-forest-900 text-cream', done: true },
  { day: 2, row: 3, span: 1, label: 'QCM Physique', style: 'bg-sun', done: true },
  { day: 3, row: 2, span: 2, label: 'Probas · Ch. 3', style: 'bg-forest-900 text-cream' },
  { day: 4, row: 1, span: 1, label: 'Algèbre', style: 'bg-paper' },
  { day: 5, row: 2, span: 2, label: 'Révision exam', style: 'bg-coral' },
]

function PlanningVisual() {
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="grid grid-cols-5 gap-2 text-center text-xs font-bold uppercase tracking-wider text-forest-900/60">
        {days.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid h-52 grid-cols-5 grid-rows-4 gap-2">
        {sessions.map((s, i) => (
          <motion.div
            key={s.label}
            className={`relative flex flex-col justify-between rounded-xl p-2 text-[0.7rem] font-semibold leading-tight ring-2 ring-forest-900 ${s.style}`}
            style={{ gridColumn: s.day, gridRow: `${s.row} / span ${s.span}` }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.1 + i * 0.09 }}
          >
            {s.label}
            {s.done && (
              <span className="grid size-5 place-items-center rounded-full bg-mint text-forest-900 ring-2 ring-forest-900">
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
          </motion.div>
        ))}
      </div>
      <motion.p
        {...pop(0.6)}
        className="mt-auto flex items-center gap-2 rounded-full bg-paper px-4 py-2.5 text-sm font-semibold ring-2 ring-forest-900"
      >
        <CalendarClock className="size-4.5 shrink-0" />
        Examen de Probabilités dans 12 jours — planning ajusté
      </motion.p>
    </div>
  )
}

/* 4. Cours & ressources ---------------------------------------------- */
const documents = [
  { title: 'Ch. 1 — Suites numériques', rotate: -9, x: '-16%' },
  { title: 'Ch. 2 — Limites', rotate: 4, x: '0%' },
  { title: 'Ch. 3 — Dérivées', rotate: -2, x: '16%', isNew: true },
]

function CoursVisual() {
  return (
    <div className="flex h-full flex-col gap-4">
      <div className="relative mx-auto h-64 w-full max-w-sm">
        {documents.map((doc, i) => (
          <motion.article
            key={doc.title}
            className="absolute inset-x-[18%] top-2 bottom-2 flex flex-col gap-3 rounded-2xl bg-paper p-4 ring-2 ring-forest-900 shadow-[4px_5px_0_0_var(--color-forest-900)]"
            initial={{ opacity: 0, y: 40, rotate: 0, x: '0%' }}
            animate={{ opacity: 1, y: 0, rotate: doc.rotate, x: doc.x }}
            transition={{ type: 'spring', stiffness: 160, damping: 16, delay: 0.1 + i * 0.12 }}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-forest-900 px-2 py-0.5 text-[0.65rem] font-bold text-cream">PDF</span>
              {doc.isNew && (
                <span className="rounded-full bg-sun px-2 py-0.5 text-[0.65rem] font-bold uppercase ring-2 ring-forest-900">
                  Nouveau
                </span>
              )}
            </div>
            <p className="font-display text-base font-bold leading-tight">{doc.title}</p>
            <div className="space-y-2">
              {[92, 78, 85, 60].map((w) => (
                <span key={w} className="block h-1.5 rounded-full bg-forest-900/15" style={{ width: `${w}%` }} />
              ))}
            </div>
            <p className="mt-auto text-xs font-semibold text-forest-900/55">Analyse 1 · L1 Informatique</p>
          </motion.article>
        ))}
      </div>
      <motion.div {...pop(0.6)} className="mt-auto flex flex-wrap gap-2 text-xs font-semibold">
        {['Analyse 1', 'Algorithmique', 'Physique', 'Anglais'].map((m) => (
          <span key={m} className="rounded-full bg-forest-900/[0.07] px-3 py-1.5 ring-1 ring-forest-900/20">
            {m}
          </span>
        ))}
      </motion.div>
    </div>
  )
}

/* 5. Exercices & QCM ------------------------------------------------- */
const options = [
  { label: 'A', text: 'O(n)' },
  { label: 'B', text: 'O(log n)', correct: true },
  { label: 'C', text: 'O(n²)' },
]

function QcmVisual() {
  return (
    <div className="flex h-full flex-col gap-4">
      <motion.div {...pop(0.05)} className="flex gap-2 text-xs font-bold">
        {['Facile', 'Moyen', 'Difficile'].map((level) => (
          <span
            key={level}
            className={`rounded-full px-3 py-1 ring-2 ring-forest-900 ${level === 'Moyen' ? 'bg-forest-900 text-cream' : 'bg-paper'}`}
          >
            {level}
          </span>
        ))}
      </motion.div>
      <motion.p {...pop(0.15)} className="font-display text-lg font-bold leading-snug sm:text-xl">
        Quelle est la complexité de la recherche dichotomique dans un tableau trié ?
      </motion.p>
      <ul className="space-y-2">
        {options.map((o, i) => (
          <motion.li
            key={o.label}
            {...pop(0.25 + i * 0.08)}
            className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold ring-2 ring-forest-900 ${
              o.correct ? 'bg-forest-900 text-cream' : 'bg-paper'
            }`}
          >
            <span
              className={`grid size-7 place-items-center rounded-full text-xs font-bold ${
                o.correct ? 'bg-mint text-forest-900' : 'bg-forest-900/10'
              }`}
            >
              {o.correct ? <Check className="size-4" strokeWidth={3} /> : o.label}
            </span>
            {o.text}
          </motion.li>
        ))}
      </ul>
      <motion.p {...pop(0.65)} className="mt-auto flex gap-2.5 rounded-2xl bg-paper/70 p-3 text-sm ring-1 ring-forest-900/20">
        <Lightbulb className="size-5 shrink-0" />
        Chaque étape divise l’intervalle de recherche par deux : on fait au plus log₂(n) comparaisons.
      </motion.p>
    </div>
  )
}

/* 6. Progression ----------------------------------------------------- */
const points = [
  [0, 118],
  [55, 104],
  [110, 110],
  [165, 82],
  [220, 70],
  [275, 48],
  [320, 30],
]
const linePath = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')
const areaPath = `${linePath} L320 150 L0 150 Z`

const chapters = [
  { name: 'Ch. 1', value: 92 },
  { name: 'Ch. 2', value: 71 },
  { name: 'Ch. 3', value: 45 },
]

function ProgressionVisual() {
  return (
    <div className="flex h-full flex-col gap-4">
      <motion.div {...pop(0.05)} className="flex items-end justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-forest-900/60">Moyenne générale</p>
          <p className="font-poster text-4xl font-extrabold">
            11,4 <span className="text-forest-900/40">→</span> 13,8
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-forest-900 px-3 py-1 text-xs font-bold text-sun">
          <TrendingUp className="size-3.5" /> +2,4 en 6 sem.
        </span>
      </motion.div>

      <svg viewBox="0 0 320 150" className="w-full overflow-visible" aria-hidden="true">
        {[40, 80, 120].map((y) => (
          <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="var(--color-forest-900)" strokeOpacity="0.12" strokeDasharray="4 6" />
        ))}
        <motion.path
          d={areaPath}
          fill="var(--color-forest-900)"
          fillOpacity="0.08"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.6 }}
        />
        <motion.path
          d={linePath}
          fill="none"
          stroke="var(--color-forest-900)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.3, ease: easeOutExpo, delay: 0.15 }}
        />
        {points.map(([x, y], i) => (
          <motion.circle
            key={x}
            cx={x}
            cy={y}
            r={i === points.length - 1 ? 8 : 5}
            fill={i === points.length - 1 ? 'var(--color-paper)' : 'var(--color-forest-900)'}
            stroke="var(--color-forest-900)"
            strokeWidth="3"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.25 + i * 0.15, type: 'spring', stiffness: 300 }}
          />
        ))}
      </svg>

      <div className="mt-auto grid grid-cols-3 gap-2">
        {chapters.map((ch, i) => (
          <motion.div {...pop(0.5 + i * 0.08)} key={ch.name} className="rounded-2xl bg-paper p-3 ring-2 ring-forest-900">
            <p className="text-xs font-bold text-forest-900/60">{ch.name}</p>
            <p className="font-display text-xl font-extrabold tabular-nums">{ch.value}%</p>
            <div className="mt-1.5 h-1.5 rounded-full bg-forest-900/10">
              <div className="h-full rounded-full bg-forest-900" style={{ width: `${ch.value}%` }} />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

const visuals = {
  assistant: AssistantVisual,
  diagnostic: DiagnosticVisual,
  planning: PlanningVisual,
  cours: CoursVisual,
  qcm: QcmVisual,
  progression: ProgressionVisual,
}

/** Affiche la maquette correspondant à `type` (clé `visual` de data/content.js). */
export default function FeatureVisual({ type }) {
  const Visual = visuals[type]
  return Visual ? <Visual /> : null
}
