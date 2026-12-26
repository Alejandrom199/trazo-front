/**
 * Atajos de teclado del editor, como datos: la hoja de atajos (tecla ?) los
 * lista desde aquí. Al agregar un atajo en el código, súmalo a este listado.
 */
export interface Shortcut {
  /** Teclas, en orden; cada una se dibuja como una tecla. */
  keys: string[];
  action: string;
}

export interface ShortcutGroup {
  title: string;
  shortcuts: Shortcut[];
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'General',
    shortcuts: [
      { keys: ['Ctrl', 'K'], action: 'Buscar en el proyecto, acciones y Aprender' },
      { keys: ['?'], action: 'Mostrar u ocultar esta hoja de atajos' },
      { keys: ['Ctrl', 'Z'], action: 'Deshacer' },
      { keys: ['Ctrl', 'Y'], action: 'Rehacer (también Ctrl + Shift + Z)' },
      { keys: ['Esc'], action: 'Cerrar el diálogo, el menú o el popup abierto' },
    ],
  },
  {
    title: 'Herramientas del lienzo',
    shortcuts: [
      { keys: ['V'], action: 'Puntero: seleccionar y mover' },
      { keys: ['H'], action: 'Mano: moverse por el lienzo' },
      { keys: ['L'], action: 'Lazo: seleccionar dibujando un área' },
      { keys: ['P'], action: 'Pluma: dibujar a mano alzada, con pluma o marcador' },
      { keys: ['E'], action: 'Borrador: quitar los trazos a mano por los que pasas' },
      { keys: ['A'], action: 'Mostrar u ocultar los artefactos' },
      { keys: ['Alt', 'arrastrar'], action: 'Desplazar el lienzo con cualquier herramienta' },
    ],
  },
  {
    title: 'Selección',
    shortcuts: [
      { keys: ['Shift', 'clic'], action: 'Sumar o quitar de la selección' },
      { keys: ['Shift', 'arrastrar'], action: 'En un vértice o en la unión de dos tramos: enderezar la flecha' },
      { keys: ['Supr'], action: 'Borrar lo seleccionado (también Retroceso)' },
      { keys: ['Ctrl', 'C'], action: 'Copiar' },
      { keys: ['Ctrl', 'X'], action: 'Cortar' },
      { keys: ['Ctrl', 'V'], action: 'Pegar' },
      { keys: ['Ctrl', 'D'], action: 'Duplicar' },
      { keys: ['Ctrl', 'G'], action: 'Agrupar lo seleccionado (con Shift, desagrupar)' },
      { keys: ['Ctrl', '↑'], action: 'Traer adelante (con Shift, al frente)' },
      { keys: ['Ctrl', '↓'], action: 'Enviar atrás (con Shift, al fondo)' },
    ],
  },
  {
    title: 'Edición',
    shortcuts: [
      { keys: ['doble clic'], action: 'Escribir el nombre de una figura o el texto de una flecha' },
      { keys: ['Enter'], action: 'En un texto o una forma: nueva línea. En el nombre de una figura UML: terminar (Shift + Enter: nueva línea)' },
      { keys: ['Ctrl', 'Enter'], action: 'Terminar de escribir un texto o una forma (también clic fuera)' },
      { keys: ['Ctrl', 'B'], action: 'Negrita mientras escribes (Ctrl + I: cursiva, Ctrl + U: subrayado)' },
      { keys: ['clic derecho'], action: 'Menú del lienzo: agregar artefactos o acciones del elemento' },
    ],
  },
];
