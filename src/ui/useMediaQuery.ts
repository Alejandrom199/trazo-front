import { useSyncExternalStore } from 'react';

/** Por debajo de aquí (teléfonos) no cabe junto a la figura lo que en escritorio la acompaña. */
export const PHONE_QUERY = '(max-width: 767px)';

/** Por debajo de aquí el inspector no es una columna: se abre encima del lienzo. */
export const INSPECTOR_SHEET_QUERY = '(max-width: 1023px)';

/** Si la pantalla cumple una condición de CSS; se actualiza al girarla o cambiar de tamaño. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
  );
}
