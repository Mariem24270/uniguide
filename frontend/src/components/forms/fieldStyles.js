// Style commun des champs : fond blanc, filet fin, halo discret au focus.
export const fieldClass = (hasError) =>
  `w-full rounded-lg bg-white px-3 py-2 text-sm text-forest-900 shadow-[0_1px_2px_rgba(19,32,26,0.04)] placeholder:text-forest-900/35 outline-none ring-1 ring-inset transition-shadow focus:ring-2 disabled:opacity-60 ${
    hasError ? 'ring-danger focus:ring-danger' : 'ring-[#d6d3c8] hover:ring-[#bfbcb0] focus:ring-[#3f7a5a]'
  }`
