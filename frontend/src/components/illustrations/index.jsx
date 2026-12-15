import { inkStroke, palette as c } from './palette'

/*
  Illustrations scolaires originales de UniGuide.
  Chaque composant est un SVG autonome au style « autocollant » :
  aplats de couleur, contour encré et ombre portée décalée (classe `sticker`).
  Elles sont décoratives (aria-hidden) et occupent toute la largeur de leur
  parent : on règle leur taille sur l’élément qui les entoure.
*/

function Svg({ viewBox, className = '', children }) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={`sticker block h-auto w-full ${className}`}
    >
      <g {...inkStroke}>{children}</g>
    </svg>
  )
}

export function Book({ className }) {
  return (
    <Svg viewBox="0 0 120 100" className={className}>
      <rect x="22" y="24" width="86" height="64" rx="5" fill={c.paper} />
      <path d="M100 34h6M100 44h6M100 54h6M100 64h6M100 74h6" strokeWidth="2" />
      <rect x="12" y="14" width="86" height="64" rx="7" fill={c.sun} />
      <path d="M28 14v64" />
      <rect x="42" y="30" width="42" height="15" rx="4" fill={c.paper} />
      <path d="M49 38h28" strokeWidth="2" />
      <path d="M63 52c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" fill={c.ink} strokeWidth="1.5" />
    </Svg>
  )
}

export function Notebook({ className }) {
  return (
    <Svg viewBox="0 0 110 120" className={className}>
      <rect x="20" y="8" width="78" height="104" rx="7" fill={c.mint} />
      <path d="M34 8v104" stroke={c.coral} strokeWidth="2.5" />
      <path d="M44 32h40M44 46h40M44 60h40M44 74h28M44 88h34" strokeWidth="2" opacity="0.45" />
      {[20, 38, 56, 74, 92].map((y) => (
        <rect key={y} x="10" y={y} width="18" height="8" rx="4" fill={c.paper} />
      ))}
    </Svg>
  )
}

export function Pencil({ className }) {
  return (
    <Svg viewBox="0 0 150 44" className={className}>
      <path d="M26 8L6 22l20 14z" fill={c.cream} />
      <path d="M6 22l7-5v10z" fill={c.ink} />
      <rect x="26" y="8" width="88" height="28" fill={c.sun} />
      <path d="M26 17.5h88M26 26.5h88" strokeWidth="1.5" opacity="0.4" />
      <rect x="114" y="8" width="12" height="28" fill={c.paper} />
      <path d="M118 8v28M122 8v28" strokeWidth="1.5" />
      <rect x="126" y="8" width="18" height="28" rx="6" fill={c.coral} />
    </Svg>
  )
}

export function Bulb({ className }) {
  return (
    <Svg viewBox="-22 -24 144 156" className={className}>
      <g stroke={c.sun} strokeWidth="5">
        <path d="M50-18v10M8 0l8 8M92 0l-8 8M-14 40h11M103 40h11" />
      </g>
      <path
        d="M50 8a34 34 0 0 1 20 61.5c-4 3-6 7.5-6 12.5v6H36v-6c0-5-2-9.5-6-12.5A34 34 0 0 1 50 8z"
        fill={c.sun}
      />
      <path d="M41 62l4.5-11 4.5 11 4.5-11 4.5 11" strokeWidth="2.5" />
      <path d="M33 28a20 20 0 0 1 12-9" stroke={c.paper} strokeWidth="5" />
      <rect x="35" y="88" width="30" height="9" rx="3" fill={c.paper} />
      <rect x="37" y="97" width="26" height="9" rx="3" fill={c.paper} />
      <path d="M43 106h14l-3 7h-8z" fill={c.ink} />
    </Svg>
  )
}

export function Diploma({ className }) {
  return (
    <Svg viewBox="0 0 150 86" className={className}>
      <rect x="18" y="14" width="114" height="44" rx="4" fill={c.paper} />
      <path d="M34 28h30M34 38h22M86 28h30M94 38h22" strokeWidth="2" opacity="0.4" />
      <rect x="6" y="9" width="18" height="54" rx="9" fill={c.cream} />
      <rect x="126" y="9" width="18" height="54" rx="9" fill={c.cream} />
      <rect x="69" y="14" width="12" height="44" fill={c.forest} />
      <path d="M75 58l-10 18 7-3 3 7z" fill={c.forest} />
      <path d="M75 58l10 18-7-3-3 7z" fill={c.forest} />
      <circle cx="75" cy="36" r="10" fill={c.sun} />
      <path d="M71 36l3 3 5-6" strokeWidth="2.5" />
    </Svg>
  )
}

export function Laptop({ className }) {
  return (
    <Svg viewBox="0 0 150 104" className={className}>
      <rect x="24" y="8" width="102" height="68" rx="7" fill={c.paper} />
      <rect x="33" y="17" width="84" height="50" rx="3" fill={c.mint} />
      <g strokeWidth="2.5">
        <rect x="44" y="45" width="9" height="14" rx="1.5" fill={c.forest} />
        <rect x="59" y="37" width="9" height="22" rx="1.5" fill={c.forest} />
        <rect x="74" y="27" width="9" height="32" rx="1.5" fill={c.sun} />
        <rect x="89" y="40" width="9" height="19" rx="1.5" fill={c.forest} />
      </g>
      <path d="M6 80h138l-9 16H15z" fill={c.cream} />
      <path d="M62 80h26v3a3 3 0 0 1-3 3H65a3 3 0 0 1-3-3z" fill={c.ink} strokeWidth="1.5" />
    </Svg>
  )
}

export function Sparkle({ className, color = c.sun }) {
  return (
    <Svg viewBox="0 0 100 100" className={className}>
      <path
        d="M50 4c4 30 16 42 46 46-30 4-42 16-46 46-4-30-16-42-46-46 30-4 42-16 46-46z"
        fill={color}
      />
    </Svg>
  )
}

export function GradCap({ className }) {
  return (
    <Svg viewBox="0 0 150 104" className={className}>
      <path d="M40 48v24c0 10 70 10 70 0V48L75 62z" fill={c.forest} />
      <path d="M75 10l66 27-66 27L9 37z" fill={c.mint} />
      <path d="M75 37l46 10v26" stroke={c.ink} />
      <circle cx="121" cy="80" r="7" fill={c.sun} />
      <circle cx="75" cy="37" r="5" fill={c.ink} />
    </Svg>
  )
}

export function Ruler({ className }) {
  return (
    <Svg viewBox="0 0 164 40" className={className}>
      <rect x="4" y="6" width="156" height="28" rx="4" fill={c.mint} />
      <path
        d={Array.from({ length: 14 }, (_, i) => `M${16 + i * 10.5} 6v${i % 2 ? 8 : 14}`).join('')}
        strokeWidth="2"
      />
    </Svg>
  )
}

export function ChatBubble({ className }) {
  return (
    <Svg viewBox="0 0 112 96" className={className}>
      <path
        d="M16 8h80a12 12 0 0 1 12 12v42a12 12 0 0 1-12 12H48L26 90V74H16A12 12 0 0 1 4 62V20A12 12 0 0 1 16 8z"
        fill={c.paper}
      />
      <circle cx="34" cy="41" r="6" fill={c.ink} />
      <circle cx="56" cy="41" r="6" fill={c.sun} />
      <circle cx="78" cy="41" r="6" fill={c.ink} />
    </Svg>
  )
}

export function Calculator({ className }) {
  return (
    <Svg viewBox="0 0 92 120" className={className}>
      <rect x="6" y="6" width="80" height="108" rx="12" fill={c.coral} />
      <rect x="17" y="17" width="58" height="24" rx="5" fill={c.mint} />
      <path d="M58 29h10" strokeWidth="2.5" />
      {[52, 72, 92].map((y) =>
        [19, 39, 59].map((x) => (
          <rect
            key={`${x}-${y}`}
            x={x}
            y={y}
            width="14"
            height="13"
            rx="3"
            fill={x === 59 && y === 92 ? c.sun : c.paper}
            strokeWidth="2.5"
          />
        )),
      )}
    </Svg>
  )
}
