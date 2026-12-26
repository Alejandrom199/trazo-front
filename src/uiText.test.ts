import { expect, it } from 'vitest';

/** El código de la app como texto, para revisar lo que escribe en pantalla. */
const sources = import.meta.glob<string>(['./**/*.{ts,tsx}', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
/** Reconoce la tecla «flecha derecha» en los atajos: no escribe la flecha en un texto. */
const KEYS = './ui/tooltip/tooltipLayout.ts';
const isComment = (line: string) => /^\s*(\/\/|\/?\*|\{\/\*)/.test(line);

it('Ningún texto de la app usa «→»: se dice con palabras («de 80 a 110», «clic derecho y…»)', () => {
  const found = Object.entries(sources)
    .filter(([path]) => path !== KEYS)
    .flatMap(([path, text]) => text.split('\n').flatMap((line, index) => (line.includes('→') && !isComment(line) ? [`${path}:${index + 1} ${line.trim().slice(0, 90)}`] : [])));
  expect(found).toEqual([]);
});
