import { importTrazoFile, TRAZO_FILE_ACCEPT, type ImportResult } from './importTrazoFile';

/**
 * Pide un archivo de Trazo y lo importa. Es una función y no un componente para que
 * cualquier menú pueda usarla, aunque se cierre al elegir. Si se cancela no pasa nada.
 */
export function pickTrazoFile(onImported: (result: ImportResult) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = TRAZO_FILE_ACCEPT;
  input.hidden = true;
  input.addEventListener('cancel', () => input.remove());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.remove();
    if (file) onImported(importTrazoFile(await file.text(), file.name));
  });
  // Dentro de la página: Safari no avisa de un selector que no está en ella.
  document.body.append(input);
  input.click();
}
