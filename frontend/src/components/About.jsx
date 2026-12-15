import { audiences, pillars } from '../data/content'
import Reveal from './ui/Reveal'
import SectionLabel from './ui/SectionLabel'

export default function About() {
  return (
    <section id="a-propos" className="scroll-mt-16 bg-cream pb-24 pt-8 text-forest-900 sm:pb-32">
      <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-7">
          <Reveal>
            <SectionLabel tone="dark">À propos</SectionLabel>
            <h2 className="mt-6 font-display text-[clamp(2rem,4vw,3.4rem)] font-extrabold leading-[1] tracking-tight">
              Un compagnon d’études,{' '}
              <span className="relative inline-block font-serif font-normal italic">
                pas
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 20"
                  preserveAspectRatio="none"
                  className="absolute -bottom-1 left-0 h-3 w-full text-sun"
                >
                  <path d="M3 14C30 4 80 2 117 10" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
                </svg>
              </span>{' '}
              un remplaçant.
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-forest-900/75">
              UniGuide ne remplace ni les enseignants ni les décisions pédagogiques officielles. Il
              donne à chaque étudiant des repères clairs et des recommandations pour mieux apprendre
              et agir plus tôt face à ses difficultés. Quand les données ne suffisent pas, il le dit
              — plutôt que de produire un diagnostic trompeur.
            </p>
          </Reveal>

          <Reveal delay={0.15}>
            <dl className="mt-10 grid gap-x-6 gap-y-5 border-t-2 border-forest-900 pt-6 sm:grid-cols-3">
              {audiences.map((a) => (
                <div key={a.label}>
                  <dt className="font-display text-lg font-extrabold">{a.label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-forest-900/70">{a.text}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <ol className="space-y-4 lg:col-span-5 lg:pt-16">
          {pillars.map((pillar, i) => {
            const Icon = pillar.icon
            return (
              <Reveal
                as="li"
                key={pillar.title}
                delay={0.1 + i * 0.1}
                className={`flex gap-5 rounded-[2rem] p-6 ring-[3px] ring-forest-900 ${
                  ['bg-paper lg:-rotate-1', 'bg-mint lg:translate-x-8 lg:rotate-1', 'bg-sun lg:-rotate-1'][i]
                }`}
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-forest-900 text-sun">
                  <Icon className="size-6" />
                </span>
                <div>
                  <h3 className="font-poster text-2xl font-extrabold uppercase leading-none">{pillar.title}</h3>
                  <p className="mt-2 leading-relaxed text-forest-900/75">{pillar.text}</p>
                </div>
              </Reveal>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
