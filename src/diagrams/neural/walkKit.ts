import type { WalkEntry, WalkState } from '@/core/model';

/** Lo que comparten el recorrido por capas y el de neurona por neurona. */

/** Un recorrido que todavía no ha hecho nada. */
export const IDLE: WalkState = { tokens: [], waiting: {}, choice: null, call: null, status: 'running', log: [], visitedNodeIds: [], visitedEdgeIds: [], nextTokenId: 1, variables: {}, computedTurns: [], appliedChanges: [], facts: [], outcome: null, choices: [] };

export const entry = (text: string, tone: WalkEntry['tone'], nodeIds: string[] = [], edgeIds: string[] = []): WalkEntry => ({ text, tone, nodeIds, edgeIds });

export const add = (known: readonly string[], ids: readonly string[]): string[] => [...new Set([...known, ...ids])];
