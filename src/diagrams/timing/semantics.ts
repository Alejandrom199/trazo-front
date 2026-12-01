import type { Narration } from '@/core/model';
import { rule, issue, node, label, ofType, connected, connection, workshopFrom, cloneTemplate, stripEdgeLabels, moveOutside } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Tiempos                                                                    */
/* -------------------------------------------------------------------------- */

export const timingSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    if (source.artifactType === 'timingLifeline' || target.artifactType === 'timingLifeline') {
      return { allowed: false, reason: 'La línea temporal contiene estados; los eventos unen invariantes de estado.' };
    }
    if (source.artifactType === 'stateInvariant' && target.artifactType === 'stateInvariant') {
      return connection(diagram, sourceId, targetId, 'timeEvent', () => true, '');
    }
    return { allowed: false, reason: 'Los eventos temporales conectan invariantes de estado.' };
  },
  rules: [
    rule('timing', 'state-outside-lifeline', 'warning', 'Estado fuera de la línea temporal', 'Cada estado observado pertenece a una línea de vida.', (diagram) =>
      ofType(diagram, 'stateInvariant')
        .filter((item) => node(diagram, item.parentId ?? '')?.artifactType !== 'timingLifeline')
        .map((item) => issue('timing.state-outside-lifeline', 'warning', `«${label(item)}» no pertenece a una línea temporal.`, 'Colócalo dentro del carril del participante.', [item.id])),
    ),
    rule('timing', 'duration-label', 'warning', 'Duración imprecisa', 'Una restricción temporal debe declarar una magnitud o un límite.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'durationConstraint' && !/(\d|ms|s\b|min|hora|día|≤|≥|<|>)/i.test(edge.label))
        .map((edge) => issue('timing.duration-label', 'warning', 'La restricción no expresa una duración verificable.', 'Incluye una magnitud, unidad o desigualdad, por ejemplo {≤ 5 min}.', [edge.sourceId, edge.targetId], [edge.id])),
    ),
    rule('timing', 'event-label', 'info', 'Evento sin causa', 'Nombrar el evento permite entender por qué cambia el estado.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'timeEvent' && !edge.label.trim())
        .map((edge) => issue('timing.event-label', 'info', 'Hay un cambio de estado sin evento.', 'Nombra la señal, operación o instante que provoca el cambio.', [edge.sourceId, edge.targetId], [edge.id])),
    ),
    rule('timing', 'duration-prop', 'info', 'Duración sin magnitud', 'La propiedad Duración ayuda a leer el tramo horizontal.', (diagram) =>
      ofType(diagram, 'stateInvariant')
        .filter((item) => {
          const value = item.props.duration;
          return typeof value !== 'number' || value <= 0;
        })
        .map((item) => issue('timing.duration-prop', 'info', `«${label(item)}» no declara una duración positiva.`, 'Indica cuántas unidades de tiempo cubre ese estado.', [item.id])),
    ),
    rule('timing', 'unordered', 'warning', 'Cambio sin secuencia', 'Los estados de una línea deberían encadenarse con eventos.', (diagram) =>
      ofType(diagram, 'timingLifeline').flatMap((lane) => {
        const states = diagram.nodes.filter((item) => item.parentId === lane.id && item.artifactType === 'stateInvariant');
        if (states.length < 2) return [];
        const linked = states.filter((item) => connected(diagram, item.id));
        return linked.length === 0
          ? [issue('timing.unordered', 'warning', `La línea «${label(lane)}» tiene estados sin eventos entre ellos.`, 'Conecta los cambios de estado con eventos temporales.', [lane.id])]
          : [];
      }),
    ),
  ],
  narrate: (diagram) => {
    const lanes = ofType(diagram, 'timingLifeline');
    if (lanes.length === 0) return [];
    const lines: Narration = [{
      text: `El diagrama observa ${lanes.length} línea${lanes.length === 1 ? '' : 's'} temporal${lanes.length === 1 ? '' : 'es'}.`,
      kind: 'start',
      depth: 0,
      nodeIds: lanes.map((item) => item.id),
      edgeIds: [],
    }];
    for (const lane of lanes) {
      const states = diagram.nodes
        .filter((item) => item.parentId === lane.id && item.artifactType === 'stateInvariant')
        .sort((a, b) => a.position.x - b.position.x);
      lines.push({
        text: `En «${label(lane)}» se observan ${states.length} estado${states.length === 1 ? '' : 's'}.`,
        kind: 'participants',
        depth: 0,
        nodeIds: [lane.id, ...states.map((item) => item.id)],
        edgeIds: [],
      });
      for (const state of states) {
        const duration = typeof state.props.duration === 'number' ? state.props.duration : null;
        lines.push({
          text: duration ? `Permanece en «${label(state)}» durante ${duration} unidades.` : `Permanece en «${label(state)}».`,
          kind: 'step',
          depth: 1,
          nodeIds: [state.id],
          edgeIds: [],
        });
      }
      for (const edge of diagram.edges.filter((item) => states.some((state) => state.id === item.sourceId))) {
        lines.push({
          text: edge.artifactType === 'durationConstraint'
            ? `Restricción ${edge.label || 'de duración'} entre «${label(node(diagram, edge.sourceId))}» y «${label(node(diagram, edge.targetId))}».`
            : `${edge.label || 'Un evento'} pasa de «${label(node(diagram, edge.sourceId))}» a «${label(node(diagram, edge.targetId))}».`,
          kind: edge.artifactType === 'durationConstraint' ? 'branch' : 'step',
          depth: 1,
          nodeIds: [edge.sourceId, edge.targetId],
          edgeIds: [edge.id],
        });
      }
    }
    return lines;
  },
  workshop: (templates) => {
    const broken = cloneTemplate(templates[0]!, 'timing.challenge.duration', 'Reto: plazos sin magnitud', 'Los eventos existen, pero las restricciones no dicen cuánto tiempo.', (diagram) => stripEdgeLabels({
      ...moveOutside(diagram, 'stateInvariant'),
      edges: diagram.edges.map((edge) => (edge.artifactType === 'durationConstraint' ? { ...edge, label: 'duración' } : edge)),
    }, 'timeEvent'));
    return workshopFrom(
      [
        { name: 'básico', description: 'Lee estados sobre un eje temporal.' },
        { name: 'intermedio', description: 'Exige duraciones y causas de cambio.' },
        { name: 'avanzado', description: 'Modela plazos, reintentos y solapes.' },
      ],
      [{
        id: 'timing-duration',
        title: 'Un vencimiento borroso',
        context: 'El préstamo cambia de estado, pero nadie fijó cuánto dura cada tramo.',
        diagram: broken,
        expectedProblems: 9,
        question: {
          id: 'timing-fix',
          prompt: '¿Qué recupera el significado temporal?',
          options: [
            { id: 'units', label: 'Declarar duraciones o restricciones con magnitudes, por ejemplo {15 días}', explanation: 'Correcto: en tiempos la distancia horizontal representa tiempo.', correct: true },
            { id: 'stack', label: 'Apilar los estados en vertical como una máquina de estados', explanation: 'Eso pierde el eje temporal.', correct: false },
            { id: 'numbers', label: 'Numerar los estados 1, 2, 3 como mensajes', explanation: 'La numeración no sustituye duraciones.', correct: false },
          ],
        },
      }],
      [{
        id: 'timing-brief',
        title: 'Sesión que expira',
        brief: 'Una sesión pasa de activa a inactiva a los 30 minutos sin actividad y luego expira.',
        questions: [{
          id: 'timing-brief-q',
          prompt: '¿Qué debe conservar el diagrama?',
          options: [
            { id: 'axis', label: 'La distancia horizontal entre cambios y una restricción {30 min}', explanation: 'Correcto: el tiempo es información de primer orden.', correct: true },
            { id: 'actors', label: 'Solo actores y casos de uso de iniciar sesión', explanation: 'Eso no captura duraciones.', correct: false },
            { id: 'packages', label: 'Paquetes Auth y Session', explanation: 'Eso no explica cuándo ocurre cada cambio.', correct: false },
          ],
        }],
      }],
      [{
        id: 'timing-compare',
        title: '¿Qué significa el eje X?',
        context: 'Comparas un diagrama de tiempos con uno de secuencia.',
        options: [
          { id: 'time', label: 'La distancia horizontal representa duración real', explanation: 'Correcto.', correct: true },
          { id: 'order', label: 'Solo el orden, igual que en secuencia', explanation: 'En secuencia el eje ordena; en tiempos también mide.', correct: false },
        ],
      }],
    );
  },
};
