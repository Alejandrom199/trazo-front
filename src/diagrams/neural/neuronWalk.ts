import type { Diagram, WalkOption, WalkReading, WalkState } from '@/core/model';
import { buildLesson, lessonEnding, readLesson, stepText, type Lesson, type LessonStep } from './lesson';
import { stepName } from './lessonCard';
import { asGiven, formatNumber, givenValue, inputCombinations, plainName, readNeurons } from './neurons';
import { listed } from './notation';
import { add, entry, IDLE } from './walkKit';

/**
 * Recorrido de una red dibujada neurona por neurona: los pasos de su lección, uno por uno. Si
 * las entradas no tienen valor se elige un ejemplo, y entonces solo hay ida: la respuesta
 * correcta escrita en el diagrama es la de un ejemplo concreto.
 */

/** Opción de probar unos valores de entrada: «neural:case:0,1». */
const CASE = 'neural:case:';

export const hasNeurons = (diagram: Diagram): boolean => readNeurons(diagram).neurons.size > 0;

export function startNeurons(diagram: Diagram): WalkState {
  const net = readNeurons(diagram);
  const title = diagram.name.trim();
  const inputIds = net.inputs.map(({ node }) => node.id);
  const opening: WalkState = { ...IDLE, log: [entry(title ? `Empieza «${title}».` : 'Empieza la red.', 'step', inputIds)] };
  const stuck = (text: string): WalkState => ({ ...opening, status: 'stuck', log: [...opening.log, entry(text, 'warning')] });

  const written = readLesson(diagram);
  if (typeof written !== 'string') return advance(opening, written.steps[0]!);
  const cases = net.inputs.some((input) => givenValue(input) === null) ? inputCombinations(net) : [];
  // Lo que impide la cuenta con cualquier ejemplo (un peso que no es un número) se dice antes de preguntar.
  const trial = cases[0] ? buildLesson(net, asGiven(net, cases[0]), false) : written;
  if (typeof trial === 'string') return stuck(trial);

  const options = cases.map((values): WalkOption => ({ edgeId: `${CASE}${values.join()}`, label: listed(net.inputs.map((input, index) => `${plainName(input)} = ${formatNumber(values[index]!)}`)) }));
  return {
    ...opening,
    tokens: [{ id: 1, nodeId: inputIds[0]!, viaEdgeId: null }],
    nextTokenId: 2,
    status: 'choice',
    choice: { tokenId: 1, nodeId: inputIds[0]!, options, suggested: null },
    log: [...opening.log, entry('Las entradas no tienen valor: elige qué ejemplo probar.', 'choice', inputIds)],
  };
}

export function stepNeurons(diagram: Diagram, state: WalkState, chosenId?: string): WalkState {
  if (state.status === 'choice') {
    const option = state.choice?.options.find(({ edgeId }) => edgeId === chosenId);
    if (!option) return state;
    const chosen: WalkState = { ...state, choice: null, status: 'running', choices: [{ nodeId: state.choice!.nodeId, edgeId: option.edgeId, label: option.label }] };
    return stepNeurons(diagram, chosen);
  }
  const lesson = lessonOf(diagram, state);
  if (state.status !== 'running' || !lesson) return state;
  const next = lesson.steps[stepsTaken(state)];
  if (next) return advance(state, next);
  return { ...state, tokens: [], status: 'finished', log: [...state.log, entry(lessonEnding(lesson), 'end', lesson.net.outputs.map(({ node }) => node.id))] };
}

export function neuronReadings(diagram: Diagram, state: WalkState): WalkReading[] {
  if (state.status === 'choice' || state.tokens.length === 0) return [];
  const step = lessonOf(diagram, state)?.steps[stepsTaken(state) - 1];
  return step ? [{ name: 'Paso', value: stepName(step) }, ...step.results] : [];
}

/** Cada paso deja una línea; antes van la de apertura y, si hubo que elegir un ejemplo, la pregunta. */
const stepsTaken = (state: WalkState): number => state.log.length - 1 - state.choices.length;

/** Con el ejemplo elegido o, si no se eligió, con lo escrito en las entradas. */
function lessonOf(diagram: Diagram, state: WalkState): Lesson | null {
  const [choice] = state.choices;
  const chosen = choice && 'edgeId' in choice ? choice.edgeId : null;
  const net = readNeurons(diagram);
  const lesson = chosen?.startsWith(CASE) ? buildLesson(net, asGiven(net, chosen.slice(CASE.length).split(',').map(Number)), false) : readLesson(diagram);
  return typeof lesson === 'string' ? null : lesson;
}

function advance(state: WalkState, step: LessonStep): WalkState {
  // Las entradas llegan todas a la vez; después la cuenta va por una figura.
  const at = step.kind === 'start' ? step.nodeIds : step.nodeIds.slice(0, 1);
  return {
    ...state,
    tokens: at.map((nodeId, index) => ({ id: state.nextTokenId + index, nodeId, viaEdgeId: null })),
    nextTokenId: state.nextTokenId + at.length,
    visitedNodeIds: add(state.visitedNodeIds, step.nodeIds),
    visitedEdgeIds: add(state.visitedEdgeIds, step.edgeIds),
    log: [...state.log, entry(stepText(step), step.direction === 'backward' ? 'parallel' : 'step', step.nodeIds, step.edgeIds)],
  };
}
