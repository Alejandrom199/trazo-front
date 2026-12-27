import { useEffect, useRef, type RefObject } from 'react';

/** Alto de lo que flota abajo en el lienzo; quien cuelga desde arriba se detiene antes. */
const VARIABLE = '--bottom-bars';

/**
 * Publica ese alto como variable de CSS. Se mide y no se fija a mano porque cambia: la tira de
 * cuadros aparece y desaparece, su nota ocupa uno o dos renglones, y en un teléfono la barra de
 * herramientas pasa a dos filas.
 */
export function useBottomBarsHeight(): RefObject<HTMLDivElement> {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bars = ref.current;
    if (!bars) return;
    const root = document.documentElement.style;
    const observer = new ResizeObserver(() => root.setProperty(VARIABLE, `${bars.offsetHeight}px`));
    observer.observe(bars);
    return () => {
      observer.disconnect();
      root.removeProperty(VARIABLE);
    };
  }, []);
  return ref;
}
