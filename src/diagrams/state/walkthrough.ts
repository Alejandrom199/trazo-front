import type { Diagram, DiagramEdge, DiagramNode, WalkEntry, WalkFact, WalkState, WalkthroughEngine } from '@/core/model';
import { StateArtifact as S } from './artifactTypes';

/**
 * Simulador paso a paso de la máquina de estados (UML 2.5, cláusula 14,
 * simplificada a una sola región activa):
 * - Empieza en el estado inicial de primer nivel y sigue su transición.
 * - Un estado con transición de finalización (sin evento) sale solo por ella.
 * - En los demás estados, la máquina ESPERA un evento: se detiene y el usuario elige
 *   cuál ocurre entre las transiciones que salen de él y de los estados
 *   compuestos que lo contienen (un compuesto reacciona en cualquiera de sus
 *   subestados).
 * - Entrar a un estado compuesto es entrar a su estado inicial interno.
 * - Un final dentro de un compuesto lo completa: sale por su transición de
 *   finalización (la que no tiene evento) o, si no tiene, se elige una salida.
 * - El historial vuelve al último subestado activo de su compuesto; la primera
 *   vez, sigue su transición por defecto o empieza por el inicial.
 * - Elección (rombo): con varias salidas se elige la guarda que se cumple.
 * - Final de primer nivel: la máquina termina; su nombre es el resultado.
 * La memoria de historial se guarda en `waiting` con la clave `historia:<compuesto>`.
 */

const HISTORY_KEY = 'historia:';
/** Tope de pasos automáticos seguidos (sin eventos): evita ciclos de pseudoestados. */
const MAX_AUTO = 100;

const entry = (text: string, tone: WalkEntry['tone'], nodeIds: string[], edgeIds: string[] = []): WalkEntry =>
  ({ text: text.charAt(0).toUpperCase() + text.slice(1), tone, nodeIds, edgeIds });
const named = (node: DiagramNode | undefined, fallback: string) => (node?.label.trim() ? `«${node.label.trim()}»` : fallback);
/** Sin evento: vacía, o solo «[guarda]» o «/ efecto». */
const isCompletion = (edge: DiagramEdge) => /^(\[|\/|$)/.test(edge.label.trim());
const isState = (node: DiagramNode | undefined) => node?.artifactType === S.state || node?.artifactType === S.compositeState;

class Machine {
  private readonly byId: Map<string, DiagramNode>;
  private readonly transitions: DiagramEdge[];
  private state: WalkState;

  constructor(private readonly diagram: Diagram, state: WalkState) {
    this.byId = new Map(diagram.nodes.map((node) => [node.id, node]));
    this.transitions = diagram.edges.filter((edge) => edge.artifactType === S.transition && this.byId.has(edge.sourceId) && this.byId.has(edge.targetId));
    this.state = { ...state, tokens: [...state.tokens], waiting: { ...state.waiting }, log: [...state.log], visitedNodeIds: [...state.visitedNodeIds], visitedEdgeIds: [...state.visitedEdgeIds], choices: [...state.choices] };
  }

  result(): WalkState {
    return this.state;
  }

  private say(item: WalkEntry) {
    this.state.log.push(item);
  }

  private visit(nodeId: string, edgeId: string | null) {
    if (!this.state.visitedNodeIds.includes(nodeId)) this.state.visitedNodeIds.push(nodeId);
    if (edgeId && !this.state.visitedEdgeIds.includes(edgeId)) this.state.visitedEdgeIds.push(edgeId);
  }

  private outgoing(nodeId: string): DiagramEdge[] {
    return this.transitions.filter((edge) => edge.sourceId === nodeId);
  }

  private parentComposite(node: DiagramNode): DiagramNode | undefined {
    const parent = node.parentId ? this.byId.get(node.parentId) : undefined;
    return parent?.artifactType === S.compositeState ? parent : undefined;
  }

  /** Transiciones que puede disparar la máquina estando en `node`: las suyas y las de sus compuestos. */
  private eventsFrom(node: DiagramNode): DiagramEdge[] {
    const own = this.outgoing(node.id);
    const inherited: DiagramEdge[] = [];
    for (let parent = this.parentComposite(node); parent; parent = this.parentComposite(parent)) inherited.push(...this.outgoing(parent.id));
    return [...own, ...inherited];
  }

  private optionLabel(edge: DiagramEdge): string {
    const target = named(this.byId.get(edge.targetId), this.byId.get(edge.targetId)?.artifactType === S.final ? 'el final' : 'el siguiente');
    return `${edge.label.trim() || '(sin evento)'}: ${target}`;
  }

  private place(nodeId: string, viaEdgeId: string | null) {
    this.state.tokens = [{ id: this.state.nextTokenId, nodeId, viaEdgeId }];
    this.state.nextTokenId += 1;
  }

  private ask(node: DiagramNode, options: DiagramEdge[], text: string) {
    this.state.status = 'choice';
    this.state.choice = { tokenId: this.state.tokens[0]!.id, nodeId: node.id, options: options.map((edge) => ({ edgeId: edge.id, label: this.optionLabel(edge) })), suggested: null };
    this.say(entry(text, 'choice', [node.id], options.map((edge) => edge.id)));
  }

  /** Sigue una transición y entra a su destino. */
  take(edge: DiagramEdge) {
    const source = this.byId.get(edge.sourceId);
    const event = edge.label.trim();
    if (event && isState(source)) this.say(entry(`ocurre «${event}».`, 'step', [edge.sourceId], [edge.id]));
    this.enter(this.byId.get(edge.targetId)!, edge.id);
  }

  /** Llega a un nodo: un estado queda activo; un pseudoestado se atraviesa en el siguiente paso. */
  private enter(node: DiagramNode, viaEdgeId: string | null) {
    this.visit(node.id, viaEdgeId);
    const parent = this.parentComposite(node);
    if (isState(node) && parent) this.state.waiting[`${HISTORY_KEY}${parent.id}`] = [node.id];
    const edges = viaEdgeId ? [viaEdgeId] : [];
    switch (node.artifactType) {
      case S.final: {
        if (parent) {
          this.say(entry(`${named(parent, 'el estado compuesto')} se completa.`, 'step', [node.id, parent.id], edges));
          this.place(parent.id, viaEdgeId);
          this.state.waiting[`completo:${parent.id}`] = [];
          return;
        }
        this.say(entry(`la máquina termina${node.label.trim() ? ` en «${node.label.trim()}»` : ''}.`, 'end', [node.id], edges));
        this.state.tokens = [];
        this.state.status = 'finished';
        this.state.outcome = node.label.trim() ? { label: node.label.trim(), from: 'final', diagramName: this.diagram.name.trim() || 'la máquina' } : null;
        return;
      }
      case S.compositeState: {
        const inner = this.diagram.nodes.find((child) => child.parentId === node.id && child.artifactType === S.initial);
        this.say(entry(`entra en ${named(node, 'el estado compuesto')}.`, 'step', [node.id], edges));
        this.place(inner ? inner.id : node.id, viaEdgeId);
        if (inner) this.visit(inner.id, null);
        return;
      }
      case S.history: {
        const owner = parent;
        const last = owner ? this.state.waiting[`${HISTORY_KEY}${owner.id}`]?.[0] : undefined;
        const resumed = last ? this.byId.get(last) : undefined;
        if (resumed) {
          this.say(entry(`el historial devuelve a ${named(resumed, 'el último subestado')}, donde se había quedado.`, 'step', [node.id, resumed.id], edges));
          this.enter(resumed, null);
          return;
        }
        this.say(entry('es la primera vez: el historial sigue por su camino por defecto.', 'step', [node.id], edges));
        this.place(node.id, viaEdgeId);
        return;
      }
      case S.choice:
        this.say(entry(`llega a una elección${node.label.trim() ? ` «${node.label.trim()}»` : ''}.`, 'step', [node.id], edges));
        this.place(node.id, viaEdgeId);
        return;
      case S.initial:
        this.place(node.id, viaEdgeId);
        return;
      default:
        this.say(entry(`la máquina está en ${named(node, 'un estado sin nombre')}.`, 'step', [node.id], edges));
        this.place(node.id, viaEdgeId);
    }
  }

  /** Un paso: atraviesa un pseudoestado o, en un estado, espera el evento. */
  advance() {
    const token = this.state.tokens[0];
    const node = token ? this.byId.get(token.nodeId) : undefined;
    if (!token || !node) return;
    const completedKey = `completo:${node.id}`;

    if (node.artifactType === S.compositeState && completedKey in this.state.waiting) {
      delete this.state.waiting[completedKey];
      const exits = this.eventsFrom(node);
      const completion = exits.filter((edge) => !edge.label.trim() && edge.sourceId === node.id);
      if (completion.length === 1) return this.take(completion[0]!);
      if (exits.length === 0) return this.stop(node, `${named(node, 'el compuesto')} se completó pero no tiene salida: la máquina queda ahí.`);
      return this.ask(node, completion.length > 1 ? completion : exits, `${named(node, 'el compuesto')} terminó: elige por dónde sale.`);
    }

    if (isState(node)) {
      // Transiciones de finalización (sin evento, a lo sumo con guarda): se disparan solas al terminar el estado.
      const completion = this.outgoing(node.id).filter(isCompletion);
      if (completion.length === 1) return this.take(completion[0]!);
      if (completion.length > 1) return this.ask(node, completion, `${named(node, 'el estado')} termina solo: elige la guarda que se cumple.`);
      const events = this.eventsFrom(node);
      if (events.length === 0) return this.stop(node, `${named(node, 'este estado')} no tiene transiciones de salida: la máquina queda aquí para siempre.`);
      return this.ask(node, events, `en ${named(node, 'este estado')} la máquina espera un evento: elige cuál ocurre.`);
    }

    const exits = this.outgoing(node.id);
    if (node.artifactType === S.history && exits.length === 0) {
      const owner = this.parentComposite(node);
      const inner = owner && this.diagram.nodes.find((child) => child.parentId === owner.id && child.artifactType === S.initial);
      if (inner) return this.enter(inner, null);
    }
    if (exits.length === 0) return this.stop(node, `${named(node, node.artifactType === S.initial ? 'el estado inicial' : 'este punto')} no tiene salida.`, 'warning');
    if (exits.length > 1) {
      if (node.artifactType === S.choice) return this.ask(node, exits, `elección${node.label.trim() ? ` «${node.label.trim()}»` : ''}: elige la guarda que se cumple.`);
      this.say(entry(`${node.artifactType === S.initial ? 'el estado inicial' : 'este pseudoestado'} tiene ${exits.length} salidas; debería tener una. Elige cuál seguir.`, 'warning', [node.id], exits.map((edge) => edge.id)));
      return this.ask(node, exits, 'elige la salida.');
    }
    this.take(exits[0]!);
  }

  private stop(node: DiagramNode, text: string, tone: WalkEntry['tone'] = 'end') {
    this.state.tokens = [];
    this.state.status = tone === 'end' ? 'finished' : 'stuck';
    this.say(entry(text, tone, [node.id]));
  }

  choose(edgeId: string) {
    const choice = this.state.choice;
    const edge = choice && this.transitions.find((candidate) => candidate.id === edgeId);
    if (!choice || !edge || !choice.options.some((option) => option.edgeId === edgeId)) return;
    this.state.choice = null;
    this.state.status = 'running';
    this.state.choices.push({ nodeId: choice.nodeId, edgeId });
    this.take(edge);
  }

  /** Sigue solo hasta que la máquina espera un evento, termina o se traba. */
  settle() {
    for (let count = 0; count < MAX_AUTO && this.state.status === 'running' && this.state.tokens.length > 0; count += 1) this.advance();
    if (this.state.status === 'running' && this.state.tokens.length > 0) {
      this.state.status = 'stuck';
      this.say(entry('las transiciones automáticas (sin evento) forman un ciclo: el recorrido se detiene.', 'warning', []));
    }
  }
}

function start(diagram: Diagram, facts: WalkFact[] = []): WalkState {
  const empty: WalkState = { tokens: [], waiting: {}, choice: null, call: null, status: 'running', log: [], visitedNodeIds: [], visitedEdgeIds: [], nextTokenId: 1, variables: {}, computedTurns: [], appliedChanges: [], facts: [...facts], outcome: null, choices: [] };
  const initial = diagram.nodes.find((node) => node.artifactType === S.initial && !node.parentId);
  if (!initial) return { ...empty, status: 'stuck', log: [entry('no hay estado inicial de primer nivel: la máquina no sabe dónde empezar.', 'warning', [])] };
  const title = diagram.name.trim();
  const machine = new Machine(diagram, { ...empty, tokens: [{ id: 0, nodeId: initial.id, viaEdgeId: null }], visitedNodeIds: [initial.id], log: [entry(title ? `empieza «${title}».` : 'empieza la máquina de estados.', 'step', [initial.id])] });
  machine.settle();
  return machine.result();
}

function step(diagram: Diagram, state: WalkState, chosenEdgeId?: string): WalkState {
  if (state.status === 'finished' || state.status === 'stuck' || state.status === 'call') return state;
  if (state.status === 'choice' && !chosenEdgeId) return state;
  const machine = new Machine(diagram, state);
  if (state.status === 'choice' && chosenEdgeId) machine.choose(chosenEdgeId);
  else machine.advance();
  machine.settle();
  return machine.result();
}

/** Resultados posibles: los nombres de sus finales de primer nivel. */
function outcomes(diagram: Diagram): string[] {
  return [...new Set(diagram.nodes.filter((node) => node.artifactType === S.final && !node.parentId).map((node) => node.label.trim()).filter(Boolean))];
}

export const stateWalkthrough: WalkthroughEngine = {
  start,
  step,
  outcomes,
  note: 'Simulación de la máquina según UML: en cada estado eliges qué evento ocurre; las transiciones sin evento (o solo con guarda) se disparan solas, entrar a un compuesto lleva a su inicial y el historial recuerda el último subestado.',
  pathsNote: 'Cada secuencia de eventos que llega a un estado final. Cada transición se usa como mucho una vez, así que los ciclos dan una vuelta.',
};
