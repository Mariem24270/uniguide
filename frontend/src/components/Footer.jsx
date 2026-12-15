import { ArrowUp } from 'lucide-react'
import { navLinks, projectInfo } from '../data/content'
import Logo from './Logo'

const year = new Date().getFullYear()

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-forest-950 pt-20 text-cream sm:pt-24">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo />
          <p className="mt-6 max-w-sm leading-relaxed text-cream/65">
            Plateforme intelligente d’accompagnement et de réussite académique pour les étudiants des
            universités et instituts supérieurs.
          </p>
          <a
            href="#accueil"
            className="group mt-8 inline-flex items-center gap-3 text-sm font-bold text-cream/80 transition-colors hover:text-sun"
          >
            <span className="grid size-10 place-items-center rounded-full ring-1 ring-cream/25 transition-all group-hover:-translate-y-1 group-hover:bg-sun group-hover:text-forest-900 group-hover:ring-sun">
              <ArrowUp className="size-4" />
            </span>
            Retour en haut
          </a>
        </div>

        <nav aria-label="Navigation du pied de page" className="md:col-span-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sun">Navigation</h2>
          <ul className="mt-5 space-y-3">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="inline-block font-display text-lg font-semibold text-cream/80 transition-all hover:translate-x-1 hover:text-cream"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-sun">Le projet</h2>
          <dl className="mt-5 space-y-4">
            {projectInfo.map((item) => (
              <div key={item.label}>
                <dt className="text-xs font-semibold uppercase tracking-wider text-cream/45">{item.label}</dt>
                <dd className="mt-0.5 font-semibold text-cream/85">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <p
        aria-hidden="true"
        className="mt-16 select-none text-center font-poster text-[17vw] font-extrabold uppercase leading-[0.8] text-cream/15 text-outline sm:mt-20"
      >
        UniGuide
      </p>

      <div className="border-t border-cream/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-sm text-cream/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {year} UniGuide · Projet réalisé dans le cadre d’un hackathon.</p>
          <p>Fait avec soin, pour chaque étudiant.</p>
        </div>
      </div>
    </footer>
  )
}
