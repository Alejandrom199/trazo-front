import type { Narration } from '@/core/model';
import { rule, issue, node, label, prop, ofType, connected, connection, workshopFrom, cloneTemplate } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Objetos                                                                    */
/* -------------------------------------------------------------------------- */

export const objectSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    if (source.artifactType === 'valueSpecification' && target.artifactType === 'valueSpecification') {
      return { allowed: false, reason: 'Dos valores no forman un enlace UML; un valor describe un objeto.' };
    }
    if (source.artifactType === 'valueSpecification' || target.artifactType === 'valueSpecification') {
      const objectEnd = source.artifactType === 'objectInstance' ? source : target;
      const valueEnd = source.artifactType === 'valueSpecification' ? source : target;
      if (objectEnd.artifactType !== 'objectInstance') {
        return { allowed: false, reason: 'Un valor solo puede enlazarse con una instancia.' };
      }
      if (diagram.edges.some((edge) => edge.artifactType === 'objectLink' && (edge.sourceId === valueEnd.id || edge.targetId === valueEnd.id))) {
        return { allowed: false, reason: 'Ese valor ya pertenece a una instancia.' };
      }
    }
    return connection(diagram, sourceId, targetId, 'objectLink', () => true, '');
  },
  rules: [
    rule('object', 'instance-notation', 'warning', 'Notación de instancia', 'Una instancia se escribe como nombre: Clase y se subraya.', (diagram) =>
      ofType(diagram, 'objectInstance')
        .filter((item) => !item.label.includes(':') && !prop(item, 'classifier'))
        .map((item) => issue('object.instance-notation', 'warning', `«${label(item)}» no indica su clasificador.`, 'Usa instancia: Clase o completa la propiedad Clasificador.', [item.id])),
    ),
    rule('object', 'value-notation', 'warning', 'Valor sin asignación', 'Un slot muestra una propiedad y su valor concreto.', (diagram) =>
      ofType(diagram, 'valueSpecification')
        .filter((item) => !(item.label.includes('=') || (prop(item, 'slotName') && prop(item, 'slotValue'))))
        .map((item) => issue('object.value-notation', 'warning', `«${label(item)}» no parece una asignación.`, 'Escribe atributo = valor o completa Nombre del slot y Valor.', [item.id])),
    ),
    rule('object', 'orphan-value', 'error', 'Valor sin objeto', 'Un valor aislado no dice a qué instancia pertenece.', (diagram) =>
      ofType(diagram, 'valueSpecification')
        .filter((item) => !connected(diagram, item.id))
        .map((item) => issue('object.orphan-value', 'error', `El valor «${label(item)}» no pertenece a ningún objeto.`, 'Conéctalo con la instancia que describe.', [item.id])),
    ),
    rule('object', 'value-degree', 'error', 'Valor compartido', 'Un slot pertenece a una sola instancia.', (diagram) =>
      ofType(diagram, 'valueSpecification')
        .filter((item) => diagram.edges.filter((edge) => edge.sourceId === item.id || edge.targetId === item.id).length > 1)
        .map((item) => issue('object.value-degree', 'error', `«${label(item)}» está enlazado a más de un objeto.`, 'Deja un solo enlace entre el valor y su instancia.', [item.id])),
    ),
    rule('object', 'no-instances', 'warning', 'Fotografía vacía', 'Sin instancias no hay fotografía del sistema.', (diagram) =>
      diagram.nodes.length === 0 || ofType(diagram, 'objectInstance').length > 0
        ? []
        : [issue('object.no-instances', 'warning', 'Solo hay valores; falta al menos una instancia.', 'Agrega un objeto con la forma nombre: Clase.')],
    ),
  ],
  narrate: (diagram) => {
    const instances = ofType(diagram, 'objectInstance');
    const values = ofType(diagram, 'valueSpecification');
    if (instances.length + values.length === 0) return [];
    const byId = new Map(diagram.nodes.map((item) => [item.id, item]));
    const lines: Narration = [{
      text: `La fotografía muestra ${instances.length} instancia${instances.length === 1 ? '' : 's'} y ${values.length} valor${values.length === 1 ? '' : 'es'} concretos.`,
      kind: 'participants',
      depth: 0,
      nodeIds: instances.map((item) => item.id),
      edgeIds: [],
    }];
    for (const instance of instances) {
      const classifier = prop(instance, 'classifier');
      lines.push({
        text: classifier ? `«${label(instance)}» es una instancia de ${classifier}.` : `Aparece la instancia «${label(instance)}».`,
        kind: 'step',
        depth: 0,
        nodeIds: [instance.id],
        edgeIds: [],
      });
      for (const edge of diagram.edges.filter((item) => item.sourceId === instance.id || item.targetId === instance.id)) {
        const otherId = edge.sourceId === instance.id ? edge.targetId : edge.sourceId;
        const other = byId.get(otherId);
        if (other?.artifactType === 'valueSpecification') {
          lines.push({
            text: `En «${label(instance)}», ${label(other)}.`,
            kind: 'branch',
            depth: 1,
            nodeIds: [instance.id, other.id],
            edgeIds: [edge.id],
          });
        } else if (other) {
          lines.push({
            text: `«${label(instance)}» se enlaza con «${label(other)}»${edge.label ? ` (${edge.label})` : ''}.`,
            kind: 'step',
            depth: 0,
            nodeIds: [instance.id, other.id],
            edgeIds: [edge.id],
          });
        }
      }
    }
    return lines;
  },
  workshop: (templates) => {
    const base = templates[0]!;
    const broken = cloneTemplate(base, 'object.challenge.values', 'Reto: valores sueltos', 'Hay valores sin dueño y una instancia sin clasificador.', (diagram) => ({
      ...diagram,
      nodes: diagram.nodes.map((item) => (item.artifactType === 'objectInstance' ? { ...item, label: item.label.split(':')[0] ?? item.label } : item)),
      edges: diagram.edges.filter((edge) => {
        const source = node(diagram, edge.sourceId);
        const target = node(diagram, edge.targetId);
        return !(source?.artifactType === 'valueSpecification' || target?.artifactType === 'valueSpecification');
      }),
    }));
    return workshopFrom(
      [
        { name: 'básico', description: 'Reconoce instancias, valores y enlaces.' },
        { name: 'intermedio', description: 'Detecta slots huérfanos y notación incompleta.' },
        { name: 'avanzado', description: 'Defiende qué pertenece a la fotografía y qué al modelo de clases.' },
      ],
      [{
        id: 'object-orphan-slots',
        title: 'Una fotografía a medias',
        context: 'Alguien copió un diagrama de clases y lo rellenó con datos, pero dejó valores sin dueño.',
        diagram: broken,
        expectedProblems: 5,
        question: {
          id: 'object-fix',
          prompt: '¿Qué corrección recupera primero el sentido de una fotografía UML?',
          options: [
            { id: 'link-values', label: 'Enlazar cada valor con la instancia que describe', explanation: 'Correcto: un slot solo tiene sentido como estado de una instancia.', correct: true },
            { id: 'timeline', label: 'Ordenar los objetos de arriba a abajo como una secuencia', explanation: 'Eso pertenece a un diagrama de secuencia, no a una fotografía de instancias.', correct: false },
            { id: 'delete-objects', label: 'Borrar las instancias y dejar solo los valores', explanation: 'Sin instancias no hay fotografía del sistema.', correct: false },
          ],
        },
      }],
      [{
        id: 'object-brief',
        title: 'Instantánea de un carrito',
        brief: 'Quieres enseñar que Ana tiene un carrito con dos teclados y que el carrito está abierto.',
        questions: [{
          id: 'object-brief-q',
          prompt: '¿Qué elementos deben aparecer?',
          options: [
            { id: 'instances', label: 'Instancias ana: Cliente, carrito9: Carrito, teclado: Producto y el valor cantidad = 2', explanation: 'Correcto: personas, objetos y datos observables en un instante.', correct: true },
            { id: 'classes', label: 'Solo las clases Cliente, Carrito y Producto', explanation: 'Eso es el molde, no la fotografía.', correct: false },
            { id: 'messages', label: 'Mensajes addItem() entre Ana y el carrito', explanation: 'Los mensajes pertenecen a un diagrama de interacción.', correct: false },
          ],
        }],
      }],
      [{
        id: 'object-compare',
        title: 'Molde o fotografía',
        context: 'Un equipo duda si su diagrama explica el tipo o un caso concreto.',
        options: [
          { id: 'photo', label: 'ana: Estudiante — prestamo42: Préstamo, con estado = Activo', explanation: 'Correcto: identidad y valores concretos.', correct: true },
          { id: 'mold', label: 'Estudiante 1 — Préstamo 0..* con atributos tipados', explanation: 'Eso describe el molde de clases, no una fotografía.', correct: false },
        ],
      }],
    );
  },
};
