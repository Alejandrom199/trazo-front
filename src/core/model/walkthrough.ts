import type { Diagram } from './diagram';
import type { VariableValues } from './expression';
import type { WalkFact, WalkOutcome, WalkSuggestion } from './walkMemory';

/**
 * Recorrido paso a paso: una simulación que mueve "tokens" por el diagrama y
 * se detiene en cada paso. Cada módulo que lo soporte da su propio motor; la
 * interfaz solo avanza, retrocede y elige caminos.
 */

/** Un token: un hilo de ejecución detenido en un nodo, listo para avanzar. */
export interface WalkToken {
  id: number;
  nodeId: string;
  /** Flecha por la que llegó (null si nació en un nodo de inicio). */
  viaEdgeId: string | null;
  /** Resultado del subproceso del que acaba de salir; lo usa la decisión que sigue (y se pierde en cualquier otro paso). */
  carried?: WalkOutcome | null;
}

/** Lo que pasó en un paso, para el registro del recorrido. */
export interface WalkEntry {
  text: string;
  tone: 'step' | 'choice' | 'parallel' | 'wait' | 'end' | 'warning';
  nodeIds: string[];
  edgeIds: string[];
}

/** Un camino que el usuario puede elegir en una decisión. */
export interface WalkOption {
  /** La flecha que sigue o, si la decisión no está dibujada (p. ej. entrenar otra vez), una clave del motor. */
  edgeId: string;
  label: string;
}

/**
 * Lo que se eligió en un punto del recorrido: la salida de una decisión, o cómo
 * terminó un subproceso (`outcome`: su resultado; null si se siguió sin entrar
 * o terminó sin resultado). La lista de elecciones identifica un camino.
 * `label` es el texto de una opción que no es una flecha del diagrama.
 */
export type WalkChoice = { nodeId: string; edgeId: string; label?: string } | { nodeId: string; outcome: string | null };

/**
 * running: avanza. choice: espera que se elija un camino. call: un token llegó a
 * un subproceso enlazado y espera que se decida entrar o seguir sin entrar.
 */
export type WalkStatus = 'running' | 'choice' | 'call' | 'finished' | 'stuck';

/**
 * Subproceso al que llegó un token: el nodo que lo invoca y lo que lo detalla,
 * su diagrama enlazado o, si aún no existe, el ejemplo del que se puede crear.
 */
export interface WalkCall {
  tokenId: number;
  nodeId: string;
  diagramId: string | null;
  templateId: string | null;
}

export interface WalkState {
  /** Tokens listos para avanzar, en orden de llegada (avanza primero el más antiguo). */
  tokens: WalkToken[];
  /** Por nodo que espera a varias entradas: las flechas por las que ya llegó un token. */
  waiting: Record<string, string[]>;
  /** Decisión pendiente: el token detenido y los caminos posibles. */
  choice: {
    tokenId: number;
    nodeId: string;
    /** Las salidas que se pueden tomar. */
    options: WalkOption[];
    /** Las que las variables descartan: se muestran, pero no se pueden tomar. */
    unmet?: WalkOption[];
    suggested: WalkSuggestion | null;
  } | null;
  /** Subproceso pendiente de decidir (status 'call'). */
  call: WalkCall | null;
  status: WalkStatus;
  log: WalkEntry[];
  /** Todo lo recorrido hasta ahora (para mostrar la cobertura del recorrido). */
  visitedNodeIds: string[];
  visitedEdgeIds: string[];
  nextTokenId: number;
  /** Cuánto valen ahora las variables de este diagrama (vacío si no tiene). */
  variables: VariableValues;
  /**
   * Decisiones que las variables tomaron solas desde la última vez que eligió el
   * usuario, con la situación en que se tomaron. Si una se repite, el bucle no termina.
   */
  computedTurns: string[];
  /** Los cambios de variables que se hicieron en este paso (ver changeKey). */
  appliedChanges: string[];
  /** Lo decidido en el recorrido (también en los subprocesos recorridos). */
  facts: WalkFact[];
  /** Cómo terminó este diagrama, si terminó en un final de actividad. */
  outcome: WalkOutcome | null;
  /** Lo elegido en este diagrama, en orden: decisiones y resultados de subprocesos. */
  choices: WalkChoice[];
  /** En qué vuelta del proceso va (ver `again`). Sin él, la primera. */
  round?: number;
  /** Etapa del motor, si dónde están los tokens no basta para saber qué toca (p. ej. la ida o la vuelta en una red neuronal). */
  stage?: string;
}

/** Un dato del recorrido que cambia de un paso a otro, p. ej. la forma del dato que sale de una capa. */
export interface WalkReading {
  name: string;
  value: string;
}

/** Lo que un subproceso recorrido le devuelve al proceso que lo invocó. */
export interface WalkReturn {
  outcome: WalkOutcome | null;
  facts: WalkFact[];
}

/** Motor de recorrido de un tipo de diagrama. Funciones puras. */
export interface WalkthroughEngine {
  /** Empieza; `facts` es lo ya decidido si se entra desde otro proceso. */
  start: (diagram: Diagram, facts?: WalkFact[]) => WalkState;
  /**
   * Otra vuelta de un recorrido terminado: el proceso empieza de nuevo (otro pedido, otro
   * cliente) con las variables como quedaron, sin nada decidido. Sin él, solo se reinicia.
   */
  again?: (diagram: Diagram, finished: WalkState) => WalkState;
  /** Avanza un paso; en una decisión pendiente, `chosenEdgeId` dice qué camino tomar. */
  step: (diagram: Diagram, state: WalkState, chosenEdgeId?: string) => WalkState;
  /**
   * Sigue después de un subproceso pendiente: 'skipped' si se decidió no entrar,
   * 'returned' si se recorrió su diagrama y se volvió. El token sale del nodo.
   */
  resumeCall?: (diagram: Diagram, state: WalkState, how: 'skipped' | 'returned', result?: WalkReturn) => WalkState;
  /** Resultados con los que puede terminar un diagrama (p. ej. los nombres de sus finales). */
  outcomes?: (diagram: Diagram) => string[];
  /**
   * Situación de la que depende el camino (p. ej. el valor de sus variables). Los
   * escenarios vuelven a tomar una salida ya usada solo si la situación cambió.
   */
  situation?: (diagram: Diagram, state: WalkState) => string;
  /** Datos del paso actual, para verlos cambiar mientras se avanza. */
  readings?: (diagram: Diagram, state: WalkState) => WalkReading[];
  /** Qué hace el recorrido, antes de empezarlo. Sin él, el texto de los procesos UML. */
  intro?: string;
  /** Cómo simula este diagrama; se muestra al pie del recorrido. Sin él, el texto de los tokens de actividad. */
  note?: string;
  /** Qué cuenta como camino en la pestaña Escenarios. Sin él, el texto de actividad. */
  pathsNote?: string;
}
