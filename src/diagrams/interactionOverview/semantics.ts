import type { Narration } from '@/core/model';
import { rule, issue, node, label, prop, ofType, connection, countRule, workshopFrom, cloneTemplate } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Interacción general                                                        */
/* -------------------------------------------------------------------------- */

export const interactionOverviewSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    if (source.artifactType === 'interactionOverviewFrame' || target.artifactType === 'interactionOverviewFrame') {
      return { allowed: false, reason: 'El marco contiene el recorrido; no es un extremo del flujo.' };
    }
    if (source.artifactType === 'interactionEnd') return { allowed: false, reason: 'Nada sale del fin del recorrido.' };
    if (target.artifactType === 'interactionStart') return { allowed: false, reason: 'Nada puede entrar al inicio.' };
    return connection(diagram, sourceId, targetId, 'interactionFlow', () => true, '');
  },
  rules: [
    rule('interactionOverview', 'start-count', 'error', 'Inicio único', 'Un recorrido necesita un punto de entrada inequívoco.', (diagram) => countRule(diagram, 'interactionStart', 1, 'interactionOverview.start-count', 'inicio')),
    rule('interactionOverview', 'end-missing', 'warning', 'Fin ausente', 'Un fin hace explícito cuándo termina el recorrido.', (diagram) =>
      diagram.nodes.some((item) => item.artifactType === 'interactionEnd') || diagram.nodes.length === 0
        ? []
        : [issue('interactionOverview.end-missing', 'warning', 'El recorrido no tiene un fin.', 'Añade un nodo final y conecta las rutas que terminan.')],
    ),
    rule('interactionOverview', 'decision-branches', 'error', 'Decisión sin alternativas', 'Una decisión debe separar al menos dos caminos.', (diagram) =>
      ofType(diagram, 'interactionDecision')
        .filter((item) => diagram.edges.filter((edge) => edge.sourceId === item.id).length < 2)
        .map((item) => issue('interactionOverview.decision-branches', 'error', `«${label(item)}» no tiene dos salidas.`, 'Añade y nombra las rutas alternativas.', [item.id])),
    ),
    rule('interactionOverview', 'unguarded-decision', 'warning', 'Salidas sin guarda', 'Las salidas de una decisión se distinguen con etiquetas.', (diagram) =>
      ofType(diagram, 'interactionDecision')
        .filter((item) => {
          const outs = diagram.edges.filter((edge) => edge.sourceId === item.id);
          return outs.length >= 2 && outs.some((edge) => !edge.label.trim());
        })
        .map((item) => issue('interactionOverview.unguarded-decision', 'warning', `Las salidas de «${label(item)}» no están etiquetadas.`, 'Nombra cada camino, por ejemplo sí / no.', [item.id])),
    ),
    rule('interactionOverview', 'outside-frame', 'warning', 'Paso fuera del marco', 'El marco delimita la interacción general.', (diagram) =>
      diagram.nodes
        .filter((item) => item.artifactType !== 'interactionOverviewFrame' && node(diagram, item.parentId ?? '')?.artifactType !== 'interactionOverviewFrame')
        .map((item) => issue('interactionOverview.outside-frame', 'warning', `«${label(item)}» está fuera del marco.`, 'Colócalo dentro de la interacción general.', [item.id])),
    ),
    rule('interactionOverview', 'ref-name', 'info', 'Referencia poco clara', 'Un uso de interacción debería nombrar el escenario reutilizado.', (diagram) =>
      ofType(diagram, 'interactionUse')
        .filter((item) => !prop(item, 'refName') && item.label.trim().length < 3)
        .map((item) => issue('interactionOverview.ref-name', 'info', `La referencia «${label(item)}» no identifica bien la interacción.`, 'Completa el nombre o la propiedad Interacción referida.', [item.id])),
    ),
  ],
  narrate: (diagram) => {
    const start = ofType(diagram, 'interactionStart')[0];
    if (!start) {
      return diagram.nodes.length
        ? [{ text: 'No hay un inicio desde el que recorrer la interacción.', kind: 'warning', depth: 0, nodeIds: [], edgeIds: [] }]
        : [];
    }
    const byId = new Map(diagram.nodes.map((item) => [item.id, item]));
    const result: Narration = [{ text: 'El mapa de interacciones comienza.', kind: 'start', depth: 0, nodeIds: [start.id], edgeIds: [] }];
    const visited = new Set<string>();
    const queue = [start.id];
    while (queue.length) {
      const id = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      for (const edge of diagram.edges.filter((item) => item.sourceId === id)) {
        const target = byId.get(edge.targetId);
        if (!target) continue;
        const ref = prop(target, 'refName');
        const text = target.artifactType === 'interactionUse'
          ? `${edge.label ? `[${edge.label}] ` : ''}ref ${ref || label(target)}`
          : `${edge.label ? `[${edge.label}] ` : ''}${label(target)}`;
        result.push({
          text,
          kind: target.artifactType === 'interactionDecision' ? 'decision' : target.artifactType === 'interactionEnd' ? 'end' : 'step',
          depth: 0,
          nodeIds: [id, target.id],
          edgeIds: [edge.id],
        });
        queue.push(target.id);
      }
    }
    return result;
  },
  workshop: (templates) => {
    const broken = cloneTemplate(templates[0]!, 'interaction-overview.challenge.decision', 'Reto: decisión ciega', 'Una decisión tiene una sola salida sin etiqueta.', (diagram) => ({
      ...diagram,
      edges: diagram.edges.filter((edge) => edge.label !== 'no').map((edge) => (edge.label === 'sí' ? { ...edge, label: '' } : edge)),
    }));
    return workshopFrom(
      [
        { name: 'básico', description: 'Sigue un mapa de interacciones con ref.' },
        { name: 'intermedio', description: 'Corrige decisiones y marcos incompletos.' },
        { name: 'avanzado', description: 'Diseña recorridos que reutilizan secuencias.' },
      ],
      [{
        id: 'overview-decision',
        title: 'Un préstamo sin alternativa',
        context: 'El recorrido decide disponibilidad, pero solo dejó un camino.',
        diagram: broken,
        expectedProblems: 1,
        question: {
          id: 'overview-fix',
          prompt: '¿Qué hace legible la decisión?',
          options: [
            { id: 'branches', label: 'Dos salidas etiquetadas, por ejemplo sí y no, hacia interacciones distintas', explanation: 'Correcto: una decisión UML separa alternativas nombradas.', correct: true },
            { id: 'stack', label: 'Convertir la decisión en un mensaje numerado', explanation: 'Eso cambia de tipo de diagrama.', correct: false },
            { id: 'delete', label: 'Eliminar el marco para simplificar', explanation: 'El marco delimita la interacción general.', correct: false },
          ],
        },
      }],
      [{
        id: 'overview-brief',
        title: 'Checkout con inventario',
        brief: 'Calcular total, reservar stock y, según haya existencia, pagar o avisar.',
        questions: [{
          id: 'overview-brief-q',
          prompt: '¿Cómo lo modelas?',
          options: [
            { id: 'refs', label: 'Usos de interacción para cada escenario y una decisión ¿Hay stock?', explanation: 'Correcto: el mapa reutiliza interacciones detalladas.', correct: true },
            { id: 'one-seq', label: 'Una sola secuencia con todos los mensajes mezclados', explanation: 'Pierde la reutilización que ofrece este diagrama.', correct: false },
            { id: 'classes', label: 'Clases Carrito, Stock y Pago', explanation: 'Eso no cuenta el recorrido entre escenarios.', correct: false },
          ],
        }],
      }],
      [{
        id: 'overview-compare',
        title: '¿Qué representa un ref?',
        context: 'Aparece un bloque redondeado rotulado ref.',
        options: [
          { id: 'interaction', label: 'Una interacción detallada y reutilizable', explanation: 'Correcto.', correct: true },
          { id: 'component', label: 'Un componente físico desplegado', explanation: 'Eso pertenece al despliegue.', correct: false },
        ],
      }],
    );
  },
};
