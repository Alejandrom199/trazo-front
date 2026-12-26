/** La «x» de las variables: igual en el botón del lienzo, en las acciones y en Propiedades. */
export function VariableIcon({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`font-serif leading-none font-semibold italic ${className}`}>x</span>;
}
