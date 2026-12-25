import { faBold, faItalic, faStrikethrough, faUnderline, type IconDefinition } from '@fortawesome/free-solid-svg-icons';
import type { TextMark } from '@/core/model';

interface TextFormat {
  mark: TextMark;
  label: string;
  icon: IconDefinition;
  /** Orden del navegador que lo pone o lo quita en lo seleccionado. */
  command: string;
  /** Tecla que, con Ctrl, hace lo mismo. */
  key?: string;
}

/** Formatos de texto que se ofrecen al escribir en el lienzo y en Propiedades. */
export const TEXT_FORMATS: readonly TextFormat[] = [
  { mark: 'bold', label: 'Negrita', icon: faBold, command: 'bold', key: 'b' },
  { mark: 'italic', label: 'Cursiva', icon: faItalic, command: 'italic', key: 'i' },
  { mark: 'underline', label: 'Subrayado', icon: faUnderline, command: 'underline', key: 'u' },
  { mark: 'strike', label: 'Tachado', icon: faStrikethrough, command: 'strikeThrough' },
];
