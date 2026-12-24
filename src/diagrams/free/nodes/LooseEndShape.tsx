/** Punta suelta de una flecha: invisible hasta pasar el ratón, que muestra de dónde se agarra. */
export function LooseEndShape() {
  return <div className="size-full cursor-move rounded-full border-[1.5px] border-accent opacity-0 transition-opacity hover:opacity-100" data-export-ignore />;
}
