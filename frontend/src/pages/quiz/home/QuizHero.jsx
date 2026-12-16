import { motion } from 'framer-motion'
import { Link } from 'react-router'
import { easeOutExpo } from '../../../lib/motion'
import { scoreStroke, scoreTone } from '../quizUtils'

/** En-tête : promesse de la page à gauche, résultats réels de l'utilisateur à droite. */
export default function QuizHero({ stats, base }) {
  return (
    <motion.header
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: easeOutExpo }}
      className="flex flex-col gap-8 pt-2 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="max-w-xl">
        <h1 className="font-display text-[2rem] font-semibold leading-[1.08] text-ink sm:text-[2.6rem]">
          Entraîne-toi 
          <span className="relative inline-block">
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ delay: 0.35, duration: 0.7, ease: easeOutExpo }}
              className="absolute inset-x-[-0.12em] bottom-[0.06em] h-[0.36em] origin-left rounded-[3px] bg-sun/80"
            />
            <span className="relative">intelligemment</span>
          </span>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">
          Choisis un cours, réponds à ton rythme et découvre exactement quoi réviser. Chaque réponse est corrigée et expliquée.
        </p>
      </div>
      {stats && <Results stats={stats} base={base} />}
    </motion.header>
  )
}

function Figure({ value, unit, label }) {
  return (
    <div>
      <dd className="tabular text-[1.9rem] font-medium leading-none text-ink">
        {value}
        {unit && <span className="ml-0.5 text-[1rem] text-subtle">{unit}</span>}
      </dd>
      <dt className="mt-2 text-[12.5px] text-muted">{label}</dt>
    </div>
  )
}

function Results({ stats, base }) {
  return (
    <div className="flex shrink-0 flex-wrap items-end gap-x-9 gap-y-6">
      <dl className="flex gap-9 [&>div]:flex [&>div]:flex-col">
        <Figure value={stats.completed} label={stats.completed > 1 ? 'QCM réalisés' : 'QCM réalisé'} />
        {stats.completed > 0 && (
          <>
            <Figure value={stats.average} unit="%" label="Réussite moyenne" />
            <Figure value={stats.answered} label="Questions traitées" />
          </>
        )}
      </dl>
      {stats.recent.length > 1 && (
        <div>
          <ul className="flex h-12 items-end gap-1.5">
            {stats.recent.map((r, i) => (
              <li key={r.id} className="h-full">
                <Link
                  to={`${base}/${r.id}`}
                  aria-label={`${r.title} : ${r.percent} %`}
                  className="group relative flex h-full w-3.5 items-end rounded-sm bg-ink/5"
                >
                  <motion.span
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(r.percent, 5)}%` }}
                    transition={{ delay: 0.2 + i * 0.04, duration: 0.6, ease: easeOutExpo }}
                    className={`w-full rounded-sm bg-current transition-opacity group-hover:opacity-75 ${scoreStroke[scoreTone(r.percent / 100)]}`}
                  />
                  <span className="tabular pointer-events-none absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {r.percent}%
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-muted">Derniers scores</p>
        </div>
      )}
    </div>
  )
}
