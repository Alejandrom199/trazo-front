import type { ReactNode } from 'react';
import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

/** Piezas comunes de las tarjetas del panel de variables. */

/** «Cuando [ … ]»: la palabra a la izquierda y lo que se elige a la derecha. */
export const Row = ({ caption, children }: { caption: string; children: ReactNode }) => (
  <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-1.5 text-[11px] text-ink-600">
    <span>{caption}</span>
    {children}
  </div>
);

/** Una operación y su valor: la operación necesita más sitio («mayor o igual que»). */
export const operationClass = 'grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-1';

/** Una tarjeta; encendida si es lo que acaba de ocurrir en el recorrido. */
export const Card = ({ isActive = false, children }: { isActive?: boolean; children: ReactNode }) => (
  <li data-active={isActive || undefined} className={`space-y-1.5 rounded-lg border p-2 ${isActive ? 'border-accent bg-accent-soft' : 'border-line bg-surface'}`}>{children}</li>
);

export const Caption = ({ children }: { children: ReactNode }) => <h4 className="mt-3 mb-1.5 text-[11px] font-semibold text-ink-600">{children}</h4>;

export const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="text-[11px] leading-snug text-danger">{children}</p>;

export const AddButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="mt-1.5 flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface text-xs font-medium text-ink-900 hover:border-accent/50 hover:text-accent">
    <FontAwesomeIcon icon={faPlus} /> {children}
  </button>
);
