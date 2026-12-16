/** Pied d'une fenêtre : actions à droite, note à gauche, toujours visible même si le contenu défile. */
export default function DialogFooter({ note, children }) {
  return (
    <div className="sticky -bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-10 -mx-5 -mb-[max(1.25rem,env(safe-area-inset-bottom))] mt-6 flex flex-col gap-2.5 border-t border-line bg-[#fbfaf6] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:-bottom-6 sm:-mx-7 sm:-mb-6 sm:flex-row sm:items-center sm:px-7 sm:pb-4">
      {note && <p className="text-[12.5px] leading-relaxed text-muted sm:flex-1">{note}</p>}
      <div className="flex flex-wrap gap-2 sm:ml-auto [&>*]:h-10 [&>*]:grow [&>*]:px-4.5 sm:[&>*]:grow-0">{children}</div>
    </div>
  )
}
