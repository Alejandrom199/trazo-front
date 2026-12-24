/** Campos donde se escribe. `math-field` es el editor de ecuaciones (un elemento propio, no un input). */
const TYPING_FIELDS = 'input, textarea, select, math-field, [contenteditable="true"]';

/** Si el evento viene de un campo donde se escribe: ahí los atajos del lienzo no deben actuar. */
export function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest(TYPING_FIELDS) !== null;
}
