import { absolutePosition, effectsAt, type Diagram, type DiagramEdge, type DiagramNode } from '@/core/model';
import { ClassArtifact as C, CLASSIFIER_TYPES } from '@/diagrams/class/artifactTypes';
import { withoutGeneralElements } from '@/diagrams/free/generalElements';
import { neuralTextLines } from '@/diagrams/neural/describe';
import { SequenceArtifact as Q } from '@/diagrams/sequence/artifactTypes';
import { buildSequenceModel } from '@/diagrams/sequence/sequenceModel';
import { StateArtifact as S } from '@/diagrams/state/artifactTypes';
import { UseCaseArtifact as U } from '@/diagrams/usecase/artifactTypes';

/**
 * Exporta un diagrama como texto de PlantUML o Mermaid, para pegarlo en un
 * informe, un README o en otra herramienta. Clases, secuencia, estados y casos
 * de uso se traducen con su notación propia; los demás tipos salen como un grafo
 * genérico de cajas y flechas con sus nombres, que conserva la estructura aunque
 * no la notación. Lo que no tiene equivalente (posiciones, colores, fragmentos
 * combinados) no se exporta.
 */
export type TextFormat = 'plantuml' | 'mermaid';

export const TEXT_FORMATS: { value: TextFormat; label: string; extension: string }[] = [
  { value: 'plantuml', label: 'PlantUML', extension: 'puml' },
  { value: 'mermaid', label: 'Mermaid', extension: 'mmd' },
];

/** Tipos con traducción propia en cada formato; el resto usa el grafo genérico. */
const NATIVE: Record<TextFormat, ReadonlySet<string>> = {
  plantuml: new Set(['class', 'sequence', 'state', 'usecase']),
  mermaid: new Set(['class', 'sequence', 'state']),
};

export function hasNativeText(diagram: Diagram, format: TextFormat): boolean {
  return NATIVE[format].has(diagram.diagramType);
}

export function diagramToText(whole: Diagram, format: TextFormat): string {
  // En su notación solo cabe lo que es del modelo; como cajas y flechas sale todo.
  const diagram = hasNativeText(whole, format) ? withoutGeneralElements(whole) : whole;
  return format === 'plantuml' ? toPlantUml(diagram) : toMermaid(diagram);
}

/* ------------------------------ utilidades ------------------------------ */

const ids = (diagram: Diagram) => new Map(diagram.nodes.map((node, index) => [node.id, `n${index + 1}`]));
const firstLine = (text: string) => text.split('\n')[0]?.trim() ?? '';
const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
const quote = (text: string) => `"${oneLine(text).replace(/"/g, "'")}"`;
const nameOf = (node: DiagramNode | undefined, fallback = 'Sin nombre') => firstLine(node?.label ?? '') || fallback;
const nodeById = (diagram: Diagram) => new Map(diagram.nodes.map((node) => [node.id, node]));
/** Lo que una figura cuenta además de su nombre: las variables que cambia, la configuración y la forma de salida de una capa, o la cuenta de una neurona. */
const extraLines = (diagram: Diagram, node: DiagramNode) => (diagram.diagramType === 'neural' ? neuralTextLines(diagram, node.id) : effectsAt(diagram.variables, node.id));
const relationText = (edge: DiagramEdge) => oneLine([edge.guard ? `[${edge.guard}]` : '', edge.label].filter(Boolean).join(' '));
/** Con las variables que cambia al salir por ella: «[no] (intentos suma 1)». */
const flowText = (diagram: Diagram, edge: DiagramEdge) => {
  const effects = effectsAt(diagram.variables, edge.id).join('; ');
  return [relationText(edge), effects && `(${effects})`].filter(Boolean).join(' ');
};

/** Compartimentos de un clasificador: nombre, atributos y operaciones, separados por «--». */
function compartments(label: string): { name: string; members: string[] } {
  const parts = label.split(/\n-{2,}\n/).map((part) => part.split('\n').map((line) => line.trim()).filter(Boolean));
  return { name: parts[0]?.[0] ?? 'Sin nombre', members: parts.slice(1).flat() };
}

/** Participantes de izquierda a derecha, como se leen. */
function orderedParticipants(diagram: Diagram) {
  const model = buildSequenceModel(diagram);
  const participants = [...model.participants].sort((a, b) => absolutePosition(diagram, a).x - absolutePosition(diagram, b).x);
  return { model, participants };
}

/* -------------------------------- PlantUML -------------------------------- */

const PLANT_CLASS_ARROW: Record<string, string> = {
  [C.association]: '--',
  [C.aggregation]: 'o--',
  [C.composition]: '*--',
  [C.generalization]: '--|>',
  [C.realization]: '..|>',
  [C.dependency]: '..>',
};

const PLANT_MESSAGE_ARROW: Record<string, string> = {
  [Q.syncMessage]: '->',
  [Q.asyncMessage]: '->>',
  [Q.replyMessage]: '-->',
  [Q.createMessage]: '-->',
};

function toPlantUml(diagram: Diagram): string {
  const lines = ['@startuml', `title ${oneLine(diagram.name) || 'Diagrama'}`];
  const alias = ids(diagram);
  const byId = nodeById(diagram);
  const ref = (id: string) => alias.get(id) ?? id;

  switch (diagram.diagramType) {
    case 'class': {
      for (const node of diagram.nodes.filter((item) => CLASSIFIER_TYPES.has(item.artifactType))) {
        const { name, members } = compartments(node.label);
        const keyword = { [C.abstractClass]: 'abstract class', [C.interface]: 'interface', [C.enumeration]: 'enum' }[node.artifactType] ?? 'class';
        lines.push(`${keyword} ${quote(name)} as ${ref(node.id)} {`, ...members.map((member) => `  ${member}`), '}');
      }
      for (const edge of diagram.edges) {
        const arrow = PLANT_CLASS_ARROW[edge.artifactType];
        if (!arrow) continue;
        const text = relationText(edge);
        lines.push(`${ref(edge.sourceId)} ${arrow} ${ref(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
      break;
    }
    case 'sequence': {
      const { model, participants } = orderedParticipants(diagram);
      for (const node of participants) lines.push(`${node.artifactType === Q.actor ? 'actor' : 'participant'} ${quote(nameOf(node))} as ${ref(node.id)}`);
      for (const { edge } of model.messages) {
        const text = (edge.artifactType === Q.createMessage ? `«create» ${relationText(edge)}` : relationText(edge)).trim();
        lines.push(`${ref(edge.sourceId)} ${PLANT_MESSAGE_ARROW[edge.artifactType] ?? '->'} ${ref(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
      for (const destruction of model.destructions) lines.push(`destroy ${ref(destruction.lifelineId)}`);
      break;
    }
    case 'state': {
      const stateRef = (id: string) => {
        const node = byId.get(id);
        if (node?.artifactType === S.initial || node?.artifactType === S.final) return '[*]';
        return ref(id);
      };
      for (const node of diagram.nodes) {
        if (node.artifactType === S.state || node.artifactType === S.compositeState) lines.push(`state ${quote(nameOf(node))} as ${ref(node.id)}`);
        else if (node.artifactType === S.choice) lines.push(`state ${ref(node.id)} <<choice>>`);
      }
      for (const edge of diagram.edges.filter((item) => item.artifactType === S.transition)) {
        const text = relationText(edge);
        lines.push(`${stateRef(edge.sourceId)} --> ${stateRef(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
      break;
    }
    case 'usecase': {
      lines.push('left to right direction');
      const boundaries = diagram.nodes.filter((node) => node.artifactType === U.systemBoundary);
      for (const node of diagram.nodes.filter((item) => item.artifactType === U.actor)) lines.push(`actor ${quote(nameOf(node))} as ${ref(node.id)}`);
      const useCaseLine = (node: DiagramNode) => `usecase ${quote(nameOf(node))} as ${ref(node.id)}`;
      for (const boundary of boundaries) {
        lines.push(`rectangle ${quote(nameOf(boundary, 'Sistema'))} {`);
        for (const node of diagram.nodes.filter((item) => item.artifactType === U.useCase && item.parentId === boundary.id)) lines.push(`  ${useCaseLine(node)}`);
        lines.push('}');
      }
      const inBoundary = new Set(boundaries.map((node) => node.id));
      for (const node of diagram.nodes.filter((item) => item.artifactType === U.useCase && !inBoundary.has(item.parentId ?? ''))) lines.push(useCaseLine(node));
      for (const edge of diagram.edges) {
        if (edge.artifactType === U.association) lines.push(`${ref(edge.sourceId)} -- ${ref(edge.targetId)}`);
        else if (edge.artifactType === U.include) lines.push(`${ref(edge.sourceId)} ..> ${ref(edge.targetId)} : <<include>>`);
        else if (edge.artifactType === U.extend) lines.push(`${ref(edge.sourceId)} ..> ${ref(edge.targetId)} : <<extend>>`);
        else if (edge.artifactType === U.generalization) lines.push(`${ref(edge.sourceId)} --|> ${ref(edge.targetId)}`);
      }
      break;
    }
    default: {
      for (const node of diagram.nodes) if (node.label.trim()) lines.push(`rectangle ${quote([nameOf(node), ...extraLines(diagram, node)].join(' / '))} as ${ref(node.id)}`);
      const named = new Set(diagram.nodes.filter((node) => node.label.trim()).map((node) => node.id));
      for (const node of diagram.nodes) if (!named.has(node.id)) lines.push(`circle "${extraLines(diagram, node).join(' / ').replace(/"/g, "'") || ' '}" as ${ref(node.id)}`);
      for (const edge of diagram.edges) {
        const text = flowText(diagram, edge);
        lines.push(`${ref(edge.sourceId)} --> ${ref(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
    }
  }
  lines.push('@enduml');
  return `${lines.join('\n')}\n`;
}

/* --------------------------------- Mermaid -------------------------------- */

const MERMAID_CLASS_ARROW: Record<string, string> = {
  [C.association]: '--',
  [C.aggregation]: 'o--',
  [C.composition]: '*--',
  [C.generalization]: '--|>',
  [C.realization]: '..|>',
  [C.dependency]: '..>',
};

const MERMAID_MESSAGE_ARROW: Record<string, string> = {
  [Q.syncMessage]: '->>',
  [Q.asyncMessage]: '-)',
  [Q.replyMessage]: '-->>',
  [Q.createMessage]: '->>',
};

/** Texto seguro dentro de una etiqueta de Mermaid. */
const mermaidText = (text: string) => oneLine(text).replace(/"/g, "'").replace(/[;#]/g, ' ');

function toMermaid(diagram: Diagram): string {
  const alias = ids(diagram);
  const byId = nodeById(diagram);
  const ref = (id: string) => alias.get(id) ?? id;
  // Entre comillas: el encabezado es YAML, y un nombre con dos puntos («Biblioteca: préstamos») no se podría leer.
  const title = ['---', `title: ${JSON.stringify(mermaidText(diagram.name) || 'Diagrama')}`, '---'];

  switch (diagram.diagramType) {
    case 'class': {
      const lines = [...title, 'classDiagram'];
      for (const node of diagram.nodes.filter((item) => CLASSIFIER_TYPES.has(item.artifactType))) {
        const { name, members } = compartments(node.label);
        lines.push(`  class ${ref(node.id)}["${mermaidText(name)}"] {`);
        const annotation = { [C.abstractClass]: '<<abstract>>', [C.interface]: '<<interface>>', [C.enumeration]: '<<enumeration>>' }[node.artifactType];
        if (annotation) lines.push(`    ${annotation}`);
        for (const member of members) lines.push(`    ${mermaidText(member)}`);
        lines.push('  }');
      }
      for (const edge of diagram.edges) {
        const arrow = MERMAID_CLASS_ARROW[edge.artifactType];
        if (!arrow) continue;
        const text = mermaidText(relationText(edge));
        lines.push(`  ${ref(edge.sourceId)} ${arrow} ${ref(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
      return `${lines.join('\n')}\n`;
    }
    case 'sequence': {
      const lines = [...title, 'sequenceDiagram'];
      const { model, participants } = orderedParticipants(diagram);
      for (const node of participants) lines.push(`  ${node.artifactType === Q.actor ? 'actor' : 'participant'} ${ref(node.id)} as ${mermaidText(nameOf(node))}`);
      for (const { edge } of model.messages) {
        const text = mermaidText(relationText(edge)) || ' ';
        lines.push(`  ${ref(edge.sourceId)}${MERMAID_MESSAGE_ARROW[edge.artifactType] ?? '->>'}${ref(edge.targetId)}: ${edge.artifactType === Q.createMessage ? `«create» ${text}`.trim() : text}`);
      }
      return `${lines.join('\n')}\n`;
    }
    case 'state': {
      const lines = [...title, 'stateDiagram-v2'];
      const stateRef = (id: string) => {
        const node = byId.get(id);
        return node?.artifactType === S.initial || node?.artifactType === S.final ? '[*]' : ref(id);
      };
      for (const node of diagram.nodes) {
        if (node.artifactType === S.state || node.artifactType === S.compositeState) lines.push(`  ${ref(node.id)} : ${mermaidText(nameOf(node))}`);
        else if (node.artifactType === S.choice) lines.push(`  state ${ref(node.id)} <<choice>>`);
      }
      for (const edge of diagram.edges.filter((item) => item.artifactType === S.transition)) {
        const text = mermaidText(relationText(edge));
        lines.push(`  ${stateRef(edge.sourceId)} --> ${stateRef(edge.targetId)}${text ? ` : ${text}` : ''}`);
      }
      return `${lines.join('\n')}\n`;
    }
    default: {
      const lines = [...title, 'flowchart TD'];
      for (const node of diagram.nodes) {
        const name = mermaidText([node.label, ...extraLines(diagram, node)].filter(Boolean).join(' / '));
        lines.push(name ? `  ${ref(node.id)}["${name}"]` : `  ${ref(node.id)}(( ))`);
      }
      for (const edge of diagram.edges) {
        const text = mermaidText(flowText(diagram, edge));
        lines.push(`  ${ref(edge.sourceId)} -->${text ? `|"${text}"|` : ''} ${ref(edge.targetId)}`);
      }
      return `${lines.join('\n')}\n`;
    }
  }
}
