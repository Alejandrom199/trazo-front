import type { Narration, ValidationIssue } from '@/core/model';
import { rule, issue, node, label, connection, messageNumber, workshopFrom, cloneTemplate, stripEdgeLabels } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Comunicación                                                               */
/* -------------------------------------------------------------------------- */

export const communicationSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    const participants = new Set(['communicationParticipant', 'communicationActor']);
    if (!participants.has(source.artifactType) || !participants.has(target.artifactType)) {
      return { allowed: false, reason: 'Los mensajes solo se intercambian entre participantes o actores.' };
    }
    return connection(diagram, sourceId, targetId, 'numberedMessage', () => true, '');
  },
  rules: [
    rule('communication', 'message-number', 'error', 'Mensaje sin orden', 'El número del mensaje reemplaza al eje temporal.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'numberedMessage' && !/^\d+(?:\.\d+)*\s*:/.test(edge.label.trim()))
        .map((edge) => issue('communication.message-number', 'error', `«${edge.label || 'Mensaje'}» no empieza con un número de orden.`, 'Usa 1: mensaje() o 1.1: mensaje().', [edge.sourceId, edge.targetId], [edge.id])),
    ),
    rule('communication', 'duplicate-number', 'warning', 'Orden repetido', 'Dos mensajes con el mismo número vuelven ambigua la lectura.', (diagram) => {
      const seen = new Map<string, string>();
      const result: ValidationIssue[] = [];
      for (const edge of diagram.edges.filter((item) => item.artifactType === 'numberedMessage')) {
        const number = edge.label.match(/^(\d+(?:\.\d+)*)\s*:/)?.[1];
        if (!number) continue;
        const previous = seen.get(number);
        if (previous) result.push(issue('communication.duplicate-number', 'warning', `El número ${number} se usa más de una vez.`, 'Asigna un orden único a cada mensaje.', [], [previous, edge.id]));
        else seen.set(number, edge.id);
      }
      return result;
    }),
    rule('communication', 'actor-receives-first', 'info', 'Inicio poco claro', 'Normalmente el actor inicia la colaboración.', (diagram) => {
      const ordered = diagram.edges.filter((edge) => edge.artifactType === 'numberedMessage').sort((a, b) => messageNumber(a.label) - messageNumber(b.label));
      const first = ordered[0];
      return first && node(diagram, first.sourceId)?.artifactType !== 'communicationActor'
        ? [issue('communication.actor-receives-first', 'info', 'El primer mensaje no parte de un actor.', 'Comprueba quién inicia realmente el escenario.', [first.sourceId], [first.id])]
        : [];
    }),
    rule('communication', 'no-messages', 'warning', 'Red sin conversación', 'Una colaboración sin mensajes no cuenta el escenario.', (diagram) =>
      diagram.nodes.length > 0 && diagram.edges.every((edge) => edge.artifactType !== 'numberedMessage')
        ? [issue('communication.no-messages', 'warning', 'Hay participantes, pero ningún mensaje numerado.', 'Agrega mensajes con orden 1:, 2:, 3:…')]
        : [],
    ),
    rule('communication', 'self-message', 'info', 'Mensaje reflexivo', 'Un mensaje a sí mismo suele modelarse con cuidado.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'numberedMessage' && edge.sourceId === edge.targetId)
        .map((edge) => issue('communication.self-message', 'info', 'Hay un mensaje de un participante hacia sí mismo.', 'Confirma que representa una operación interna y no un error de enlace.', [edge.sourceId], [edge.id])),
    ),
  ],
  narrate: (diagram) => {
    const messages = [...diagram.edges].filter((edge) => edge.artifactType === 'numberedMessage').sort((a, b) => messageNumber(a.label) - messageNumber(b.label));
    const participants = diagram.nodes.filter((item) => item.artifactType === 'communicationParticipant' || item.artifactType === 'communicationActor');
    if (participants.length === 0) return [];
    const lines: Narration = [{
      text: `La colaboración reúne ${participants.length} participantes y ${messages.length} mensajes numerados.`,
      kind: 'participants',
      depth: 0,
      nodeIds: participants.map((item) => item.id),
      edgeIds: [],
    }];
    for (const edge of messages) {
      const depth = (edge.label.match(/\./g) ?? []).length;
      lines.push({
        text: `${edge.label || 'Mensaje'}: de «${label(node(diagram, edge.sourceId))}» a «${label(node(diagram, edge.targetId))}».`,
        kind: 'step',
        depth,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id],
      });
    }
    return lines;
  },
  workshop: (templates) => {
    const broken = cloneTemplate(templates[0]!, 'communication.challenge.numbers', 'Reto: mensajes sin orden', 'La red existe, pero los mensajes perdieron su numeración.', (diagram) => stripEdgeLabels(diagram, 'numberedMessage'));
    return workshopFrom(
      [
        { name: 'básico', description: 'Lee la red y la numeración de mensajes.' },
        { name: 'intermedio', description: 'Detecta órdenes repetidos o ausentes.' },
        { name: 'avanzado', description: 'Elige cuándo preferir comunicación frente a secuencia.' },
      ],
      [{
        id: 'communication-numbers',
        title: 'Una red mudada',
        context: 'Al pasar de secuencia a comunicación se perdieron los números.',
        diagram: broken,
        expectedProblems: 4,
        question: {
          id: 'communication-fix',
          prompt: '¿Qué restaura el orden del escenario?',
          options: [
            { id: 'numbers', label: 'Numerar cada mensaje como 1:, 2:, 3: o 1.1:', explanation: 'Correcto: en comunicación el número reemplaza al eje temporal.', correct: true },
            { id: 'stack', label: 'Apilar los participantes de arriba a abajo', explanation: 'La posición no define el orden en este diagrama.', correct: false },
            { id: 'colors', label: 'Colorear las flechas según el emisor', explanation: 'El color no sustituye la numeración UML.', correct: false },
          ],
        },
      }],
      [{
        id: 'communication-brief',
        title: 'Quién habla con quién',
        brief: 'Un estudiante pide un préstamo; el portal consulta el catálogo y crea el préstamo.',
        questions: [{
          id: 'communication-brief-q',
          prompt: '¿Qué vista destaca mejor el acoplamiento?',
          options: [
            { id: 'network', label: 'Una red con Estudiante, Portal, Catálogo y Servicio, y mensajes 1..4', explanation: 'Correcto: se ve la estructura de colaboración.', correct: true },
            { id: 'states', label: 'Los estados Solicitado y Activo del préstamo', explanation: 'Eso explica el ciclo de vida, no la red.', correct: false },
            { id: 'packages', label: 'Paquetes Portal y Dominio con dependencias', explanation: 'Eso es arquitectura a gran escala.', correct: false },
          ],
        }],
      }],
      [{
        id: 'communication-compare',
        title: 'Secuencia o comunicación',
        context: 'El equipo quiere ver qué servicios quedan más acoplados.',
        options: [
          { id: 'comm', label: 'Diagrama de comunicación con la red y mensajes numerados', explanation: 'Correcto: enfatiza la topología de la colaboración.', correct: true },
          { id: 'seq', label: 'Solo una secuencia larga con muchos fragmentos', explanation: 'La secuencia prioriza el tiempo, no el acoplamiento estructural.', correct: false },
        ],
      }],
    );
  },
};
