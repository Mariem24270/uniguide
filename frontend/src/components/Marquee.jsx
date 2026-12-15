import { marqueeItems } from '../data/content'

function Track({ items, className = '' }) {
  // Le contenu est dupliqué pour une boucle sans couture (translateX -50%).
  const loop = [...items, ...items]
  return (
    <div className={`flex w-max motion-reduce:animate-none ${className}`}>
      {loop.map((item, i) => (
        <span key={i} className="flex items-center gap-8 px-4 sm:gap-10 sm:px-5">
          {item}
          <span aria-hidden="true" className="text-[0.6em]">
            ✦
          </span>
        </span>
      ))}
    </div>
  )
}

/** Deux bandeaux croisés qui font la transition entre le Hero et la suite. */
export default function Marquee() {
  return (
    <div aria-hidden="true" className="relative z-10 -my-6 overflow-hidden py-14 sm:py-16">
      <div className="absolute inset-x-[-5%] top-1/2 -translate-y-1/2 rotate-2 bg-forest-700 py-3 font-poster text-xl font-extrabold uppercase text-cream/40 sm:py-4 sm:text-3xl">
        <Track items={marqueeItems} className="animate-marquee-reverse" />
      </div>
      <div className="relative -mx-[5%] -rotate-2 bg-sun py-3 font-poster text-xl font-extrabold uppercase text-forest-900 shadow-[0_12px_40px_-10px_rgb(0_0_0/0.6)] sm:py-4 sm:text-3xl">
        <Track items={marqueeItems} className="animate-marquee" />
      </div>
    </div>
  )
}
