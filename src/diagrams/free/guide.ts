import type { DiagramGuide } from '@/core/registry';
import { FreeArtifact as F } from './artifactTypes';

export const freeGuide: DiagramGuide = {
  summary: 'Un lienzo sin reglas: formas generales, texto, ecuaciones y las herramientas de todos los demás diagramas en un mismo dibujo.',
  purposes: ['Hacer un boceto o un mapa de ideas.', 'Explicar un tema con figuras y ecuaciones.', 'Juntar en una vista piezas de varios diagramas.'],
  whenToUse: ['Cuando ninguna notación cubre todo lo que quieres contar.', 'En apuntes de matemáticas, física o arquitectura.', 'Para una lámina de presentación.'],
  whenNotToUse: ['Cuando existe un diagrama específico: ese revisa los errores y se puede recorrer paso a paso.', 'Si el lector espera UML estricto.'],
  keyIdea: { title: 'Aquí el significado lo pones tú', text: 'Nada se valida, así que sé constante: la misma forma y el mismo color para la misma clase de idea, y un texto donde haya duda.' },
  howToRead: [
    { title: 'Empieza por los títulos y textos', text: 'Dicen de qué trata el dibujo y cada una de sus partes.', artifactTypes: [F.heading, F.text] },
    { title: 'Reconoce las formas', text: 'Las que se repiten suelen representar lo mismo.', artifactTypes: [F.rectangle, F.ellipse, F.diamond] },
    { title: 'Sigue las conexiones', text: 'La flecha da un orden; la línea solo une.', artifactTypes: [F.arrow, F.plainLine] },
    { title: 'Lee las ecuaciones', text: 'Se arman con estructuras y símbolos, y se ven con notación matemática.', artifactTypes: [F.equation, F.fraction, F.summation] },
  ],
};
