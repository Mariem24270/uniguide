import { Link } from 'react-router'
import { Book, Pencil, Sparkle } from '../components/illustrations'
import Button from '../components/ui/Button'
import Floating from '../components/ui/Floating'

export default function NotFound() {
  return (
    <main className="relative grid min-h-svh place-items-center overflow-hidden bg-forest-900 px-6 text-center text-cream">
      <Floating className="absolute left-[10%] top-[18%] w-28" rotate={-20}>
        <Pencil />
      </Floating>
      <Floating delay={0.2} className="absolute bottom-[14%] right-[10%] w-28" rotate={14}>
        <Book />
      </Floating>
      <Floating delay={0.3} className="absolute right-[24%] top-[22%] w-8">
        <Sparkle />
      </Floating>

      <div className="relative">
        <Link to="/" className="font-display text-2xl font-extrabold tracking-tight">
          Uni<span className="text-sun">Guide</span>
        </Link>
        <p className="mt-8 -rotate-3 font-poster text-[clamp(6rem,22vw,12rem)] font-extrabold leading-none text-3d">404</p>
        <h1 className="mt-6 font-display text-2xl font-extrabold sm:text-3xl">Cette page s’est perdue entre deux chapitres.</h1>
        <p className="mt-3 text-cream/65">L’adresse demandée n’existe pas ou a été déplacée.</p>
        <Button to="/" className="mt-8">
          Retour à l’accueil
        </Button>
      </div>
    </main>
  )
}
