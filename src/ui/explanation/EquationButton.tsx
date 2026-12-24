import { faSquareRootVariable } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

/** Abre el editor de símbolos para un texto que es una ecuación. */
export function EquationButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-line text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent"
    >
      <FontAwesomeIcon icon={faSquareRootVariable} />
      Editar con símbolos
    </button>
  );
}
