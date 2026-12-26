import type { Narration } from '@/core/model';
import { rule, issue, node, label, prop, ofType, connection, workshopFrom, cloneTemplate, moveOutside } from '@/diagrams/shared/semanticsKit';
import type { SimpleModuleSemantics } from '@/diagrams/shared/simpleModule';

/* -------------------------------------------------------------------------- */
/* Perfiles                                                                   */
/* -------------------------------------------------------------------------- */

export const profileSemantics: SimpleModuleSemantics = {
  resolveConnection: (diagram, sourceId, targetId) => {
    const source = node(diagram, sourceId);
    const target = node(diagram, targetId);
    if (!source || !target) return { allowed: false, reason: 'Uno de los extremos ya no existe.' };
    if (source.artifactType === 'stereotype' && target.artifactType === 'metaclass') {
      return connection(diagram, sourceId, targetId, 'extension', () => true, '');
    }
    if (source.artifactType === 'metaclass' && target.artifactType === 'stereotype') {
      return { allowed: false, reason: 'La extensión UML va del estereotipo hacia la metaclase, no al revés.' };
    }
    if (source.artifactType === 'profile' || target.artifactType === 'profile') {
      return { allowed: false, reason: 'El perfil contiene elementos; no se conecta como un extremo de relación.' };
    }
    if ((source.artifactType === 'stereotype' || source.artifactType === 'metaclass') && (target.artifactType === 'stereotype' || target.artifactType === 'metaclass')) {
      return connection(diagram, sourceId, targetId, 'profileReference', () => true, '');
    }
    return { allowed: false, reason: 'En un perfil solo se relacionan estereotipos y metaclases.' };
  },
  rules: [
    rule('profile', 'stereotype-outside', 'warning', 'Estereotipo fuera del perfil', 'Los estereotipos pertenecen al paquete que define el perfil.', (diagram) =>
      ofType(diagram, 'stereotype')
        .filter((item) => node(diagram, item.parentId ?? '')?.artifactType !== 'profile')
        .map((item) => issue('profile.stereotype-outside', 'warning', `«${label(item)}» está fuera de un perfil.`, 'Colócalo dentro del paquete «profile».', [item.id])),
    ),
    rule('profile', 'extension-direction', 'error', 'Extensión inválida', 'La extensión UML va del estereotipo hacia la metaclase.', (diagram) =>
      diagram.edges
        .filter((edge) => edge.artifactType === 'extension' && (node(diagram, edge.sourceId)?.artifactType !== 'stereotype' || node(diagram, edge.targetId)?.artifactType !== 'metaclass'))
        .map((edge) => issue('profile.extension-direction', 'error', 'Una extensión no une un estereotipo con una metaclase.', 'Conéctala desde el estereotipo hasta la metaclase.', [edge.sourceId, edge.targetId], [edge.id])),
    ),
    rule('profile', 'unextended-stereotype', 'warning', 'Estereotipo sin metaclase', 'Sin extensión no se sabe dónde puede aplicarse el estereotipo.', (diagram) =>
      ofType(diagram, 'stereotype')
        .filter((item) => !diagram.edges.some((edge) => edge.artifactType === 'extension' && edge.sourceId === item.id) && !prop(item, 'baseMetaclass'))
        .map((item) => issue('profile.unextended-stereotype', 'warning', `«${label(item)}» no extiende ninguna metaclase.`, 'Añade una extensión o indica la metaclase base.', [item.id])),
    ),
    rule('profile', 'empty-profile', 'info', 'Perfil vacío', 'Un perfil sin estereotipos no aporta vocabulario.', (diagram) =>
      ofType(diagram, 'profile')
        .filter((item) => !diagram.nodes.some((child) => child.parentId === item.id && child.artifactType === 'stereotype'))
        .map((item) => issue('profile.empty-profile', 'info', `El perfil «${label(item)}» no contiene estereotipos.`, 'Agrega al menos un estereotipo dentro del paquete.', [item.id])),
    ),
    rule('profile', 'metaclass-style', 'info', 'Metaclase poco reconocible', 'Las metaclases suelen usar nombres del metamodelo UML.', (diagram) =>
      ofType(diagram, 'metaclass')
        .filter((item) => !/^[A-Z][A-Za-z0-9]+$/.test(item.label.trim()))
        .map((item) => issue('profile.metaclass-style', 'info', `«${label(item)}» no parece una metaclase UML.`, 'Usa nombres como Class, Component u Operation.', [item.id])),
    ),
  ],
  narrate: (diagram) => {
    const profiles = ofType(diagram, 'profile');
    const stereotypes = ofType(diagram, 'stereotype');
    if (profiles.length + stereotypes.length === 0) return [];
    const lines: Narration = [{
      text: `El perfil define ${stereotypes.length} estereotipo${stereotypes.length === 1 ? '' : 's'} para adaptar UML.`,
      kind: 'start',
      depth: 0,
      nodeIds: [...profiles, ...stereotypes].map((item) => item.id),
      edgeIds: [],
    }];
    for (const stereotype of stereotypes) {
      const extension = diagram.edges.find((edge) => edge.artifactType === 'extension' && edge.sourceId === stereotype.id);
      const metaclass = extension ? node(diagram, extension.targetId) : undefined;
      const base = prop(stereotype, 'baseMetaclass') || (metaclass ? label(metaclass) : '');
      lines.push({
        text: base ? `«${label(stereotype)}» extiende ${base}.` : `«${label(stereotype)}» todavía no declara a qué metaclase se aplica.`,
        kind: extension ? 'step' : 'warning',
        depth: 0,
        nodeIds: extension ? [stereotype.id, extension.targetId] : [stereotype.id],
        edgeIds: extension ? [extension.id] : [],
      });
    }
    for (const edge of diagram.edges.filter((item) => item.artifactType === 'profileReference')) {
      lines.push({
        text: `«${label(node(diagram, edge.sourceId))}» se relaciona con «${label(node(diagram, edge.targetId))}»${edge.label ? ` (${edge.label})` : ''}.`,
        kind: 'branch',
        depth: 0,
        nodeIds: [edge.sourceId, edge.targetId],
        edgeIds: [edge.id],
      });
    }
    return lines;
  },
  workshop: (templates) => {
    const broken = cloneTemplate(templates[0]!, 'profile.challenge.direction', 'Reto: extensión al revés', 'La flecha de extensión apunta en el sentido incorrecto.', (diagram) => ({
      ...moveOutside(diagram, 'stereotype'),
      edges: diagram.edges.map((edge) => (edge.artifactType === 'extension' ? { ...edge, sourceId: edge.targetId, targetId: edge.sourceId } : edge)),
    }));
    return workshopFrom(
      [
        { name: 'básico', description: 'Reconoce perfil, estereotipo y metaclase.' },
        { name: 'intermedio', description: 'Corrige la dirección de las extensiones.' },
        { name: 'avanzado', description: 'Decide cuándo un estereotipo aporta más que una nota.' },
      ],
      [{
        id: 'profile-extension',
        title: 'Un perfil que no se puede aplicar',
        context: 'El equipo dibujó estereotipos fuera del paquete y extendió metaclases hacia estereotipos.',
        diagram: broken,
        expectedProblems: 8,
        question: {
          id: 'profile-fix',
          prompt: '¿Cuál es la corrección UML imprescindible?',
          options: [
            { id: 'direction', label: 'Invertir la extensión para que salga del estereotipo hacia la metaclase', explanation: 'Correcto: Extension va de Stereotype a Metaclass.', correct: true },
            { id: 'rename', label: 'Renombrar el perfil como paquete de clases', explanation: 'Eso elimina la intención de adaptar UML.', correct: false },
            { id: 'messages', label: 'Numerar las extensiones como mensajes', explanation: 'Los perfiles no ordenan comportamiento.', correct: false },
          ],
        },
      }],
      [{
        id: 'profile-brief',
        title: 'Vocabulario de persistencia',
        brief: 'Quieres marcar clases como entidades y operaciones como consultas auditadas.',
        questions: [{
          id: 'profile-brief-q',
          prompt: '¿Qué metaclases debes extender?',
          options: [
            { id: 'class-op', label: 'Class para «entity» y Operation para «audited»', explanation: 'Correcto: cada estereotipo declara dónde puede aplicarse.', correct: true },
            { id: 'node', label: 'Node y Artifact', explanation: 'Eso sería un perfil de despliegue, no de persistencia.', correct: false },
            { id: 'actor', label: 'Actor y UseCase', explanation: 'Eso modela alcance, no persistencia.', correct: false },
          ],
        }],
      }],
      [{
        id: 'profile-compare',
        title: '¿Estereotipo o clase?',
        context: 'Hay que marcar componentes que exponen APIs HTTP.',
        options: [
          { id: 'stereo', label: 'Un estereotipo «endpoint» que extiende Operation o Component', explanation: 'Correcto: añade significado a UML sin inventar otra clase de dominio.', correct: true },
          { id: 'class', label: 'Una clase Endpoint con atributos url y método', explanation: 'Puede servir en el dominio, pero no adapta la notación UML de los demás diagramas.', correct: false },
        ],
      }],
    );
  },
};
