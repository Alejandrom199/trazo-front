import type { Narration } from '@/core/model';
import { rule, issue, node, label, prop, ofType, connected, connection, workshopFrom, cloneTemplate } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Estructura compuesta                                                       */
/* -------------------------------------------------------------------------- */

export const compositeSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    if (source.artifactType === 'structuredClassifier' || target.artifactType === 'structuredClassifier') {
      return { allowed: false, reason: 'El clasificador es el marco; las conexiones van entre partes y puertos.' };
    }
    if (source.artifactType === 'port' && target.artifactType === 'part') {
      return connection(diagram, sourceId, targetId, 'delegationConnector', () => true, '');
    }
    if (source.artifactType === 'part' && target.artifactType === 'port') {
      return { allowed: false, reason: 'La delegación entra por el puerto y llega a la parte, no al revés.' };
    }
    if (['part', 'port'].includes(source.artifactType) && ['part', 'port'].includes(target.artifactType)) {
      return connection(diagram, sourceId, targetId, 'connector', () => true, '');
    }
    return { allowed: false, reason: 'Los conectores internos solo unen partes y puertos.' };
  },
  rules: [
    rule('composite', 'outside-classifier', 'warning', 'Elemento fuera del clasificador', 'Las partes y puertos describen el interior de un clasificador estructurado.', (diagram) =>
      diagram.nodes
        .filter((item) => ['part', 'port'].includes(item.artifactType) && node(diagram, item.parentId ?? '')?.artifactType !== 'structuredClassifier')
        .map((item) => issue('composite.outside-classifier', 'warning', `«${label(item)}» está fuera del clasificador.`, 'Colócalo dentro del marco que está describiendo.', [item.id])),
    ),
    rule('composite', 'delegation-shape', 'error', 'Delegación inválida', 'Una delegación lleva la interacción desde un puerto hacia una parte interna.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'delegationConnector' && (node(diagram, edge.sourceId)?.artifactType !== 'port' || node(diagram, edge.targetId)?.artifactType !== 'part'))
        .map((edge) => issue('composite.delegation-shape', 'error', 'La delegación no va de un puerto a una parte.', 'Conéctala desde el puerto hasta la parte.', [edge.sourceId, edge.targetId], [edge.id])),
    ),
    rule('composite', 'unused-port', 'warning', 'Puerto sin delegación', 'Un puerto debe conducir la interacción hacia la estructura interna.', (diagram) =>
      ofType(diagram, 'port')
        .filter((item) => !diagram.edges.some((edge) => edge.artifactType === 'delegationConnector' && edge.sourceId === item.id))
        .map((item) => issue('composite.unused-port', 'warning', `El puerto «${label(item)}» no delega en ninguna parte.`, 'Conéctalo con la parte que atiende la interacción.', [item.id])),
    ),
    rule('composite', 'part-type', 'warning', 'Parte sin tipo', 'Una parte declara un rol tipado dentro del clasificador.', (diagram) =>
      ofType(diagram, 'part')
        .filter((item) => !item.label.includes(':') && !prop(item, 'partType'))
        .map((item) => issue('composite.part-type', 'warning', `«${label(item)}» no declara su tipo.`, 'Usa rol: Tipo o completa la propiedad Tipo.', [item.id])),
    ),
    rule('composite', 'lonely-part', 'info', 'Parte desconectada', 'Una parte sin conectores puede estar incompleta.', (diagram) =>
      ofType(diagram, 'part')
        .filter((item) => !connected(diagram, item.id))
        .map((item) => issue('composite.lonely-part', 'info', `La parte «${label(item)}» no colabora con nadie.`, 'Conéctala a otra parte o recibe una delegación.', [item.id])),
    ),
  ],
  narrate: (diagram) => {
    const classifiers = ofType(diagram, 'structuredClassifier');
    const parts = ofType(diagram, 'part');
    const ports = ofType(diagram, 'port');
    if (classifiers.length + parts.length === 0) return [];
    const lines: Narration = [{
      text: `${classifiers[0] ? `«${label(classifiers[0])}»` : 'El clasificador'} abre su interior con ${parts.length} parte${parts.length === 1 ? '' : 's'} y ${ports.length} puerto${ports.length === 1 ? '' : 's'}.`,
      kind: 'participants',
      depth: 0,
      nodeIds: [...classifiers, ...parts, ...ports].map((item) => item.id),
      edgeIds: [],
    }];
    for (const edge of diagram.edges.filter((item) => item.artifactType === 'delegationConnector')) {
      lines.push({
        text: `El puerto «${label(node(diagram, edge.sourceId))}» delega en «${label(node(diagram, edge.targetId))}».`,
        kind: 'branch',
        depth: 0,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id],
      });
    }
    for (const edge of diagram.edges.filter((item) => item.artifactType === 'connector')) {
      lines.push({
        text: `«${label(node(diagram, edge.sourceId))}» colabora con «${label(node(diagram, edge.targetId))}».`,
        kind: 'step',
        depth: 0,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id],
      });
    }
    return lines;
  },
  workshop: (templates) => {
    const broken = cloneTemplate(templates[0]!, 'composite.challenge.port', 'Reto: puerto sin delegación', 'El puerto externo no llega a ninguna parte.', (diagram) => ({
      ...diagram,
      edges: diagram.edges.filter((edge) => edge.artifactType !== 'delegationConnector'),
    }));
    return workshopFrom(
      [
        { name: 'básico', description: 'Reconoce clasificador, partes y puertos.' },
        { name: 'intermedio', description: 'Explica delegaciones y conectores internos.' },
        { name: 'avanzado', description: 'Decide qué abrir y qué dejar como caja negra.' },
      ],
      [{
        id: 'composite-port',
        title: 'Una API que no entra',
        context: 'El servicio muestra partes internas, pero el puerto HTTP quedó decorativo.',
        diagram: broken,
        expectedProblems: 2,
        question: {
          id: 'composite-fix',
          prompt: '¿Qué falta para que el puerto cumpla su papel?',
          options: [
            { id: 'delegate', label: 'Una delegación desde el puerto hacia la parte que atiende la petición', explanation: 'Correcto: el puerto conduce la interacción al interior.', correct: true },
            { id: 'message', label: 'Numerar mensajes entre las partes', explanation: 'Eso sería comunicación o secuencia, no estructura interna.', correct: false },
            { id: 'outside', label: 'Sacar las partes fuera del clasificador', explanation: 'Rompería precisamente la idea de abrir la caja negra.', correct: false },
          ],
        },
      }],
      [{
        id: 'composite-brief',
        title: 'Abrir un carrito',
        brief: 'El carrito recibe peticiones por una API y calcula totales con un servicio de precios.',
        questions: [{
          id: 'composite-brief-q',
          prompt: '¿Qué estructura interna encaja?',
          options: [
            { id: 'parts', label: 'Puerto API con controlador; controlador con cálculo; cálculo con precios', explanation: 'Correcto: delegación al entrar y conectores entre colaboradores.', correct: true },
            { id: 'classes', label: 'Solo asociaciones entre clases Carrito y Precio', explanation: 'Eso no muestra el ensamblaje interno de una pieza.', correct: false },
            { id: 'states', label: 'Estados Vacío, Lleno y Pagado', explanation: 'Eso describe el ciclo de vida, no la estructura.', correct: false },
          ],
        }],
      }],
      [{
        id: 'composite-compare',
        title: 'Componente o interior',
        context: 'Hay que explicar cómo un servicio atiende HTTP.',
        options: [
          { id: 'interior', label: 'Estructura compuesta con puerto, controlador y repositorio', explanation: 'Correcto cuando importa el ensamblaje interno.', correct: true },
          { id: 'boxes', label: 'Dos cajas Component unidas por una dependencia', explanation: 'Sirve para el mapa externo, no para abrir la pieza.', correct: false },
        ],
      }],
    );
  },
};
