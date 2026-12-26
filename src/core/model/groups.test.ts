import { describe, expect, it } from 'vitest';
import { parseDiagram } from '@/core/persistence/diagramFormat';
import { useDiagramStore } from '@/core/store/diagramStore';
import { copySelection, pasteClipboard } from './clipboard';
import { DEFAULT_EDGE_SHAPE, type Diagram, type DiagramNode } from './diagram';
import { CURRENT_SCHEMA_VERSION } from './diagram';
import { diffDiagrams, diffSize } from './diagramDiff';
import { createEmptyDiagram } from './factories';
import { clickedNodeIds, createGroupId, groupNodes, renameGroup, selectedGroup, ungroup, withWholeGroups } from './groups';
import { moveNodes } from './operations';

const node = (id: string, x = 0): DiagramNode => ({ id, artifactType: 'action', label: id, position: { x, y: 0 }, size: { width: 100, height: 50 }, parentId: null, props: {}, notes: '', locked: false });
const edge = { id: 'ab', artifactType: 'controlFlow', sourceId: 'a', targetId: 'b', guard: null, label: '', ...DEFAULT_EDGE_SHAPE, waypoints: [{ x: 50, y: 80 }], props: {} };
const plain: Diagram = { ...createEmptyDiagram({ diagramType: 'activity', name: 'x' }), nodes: ['a', 'b', 'c', 'd'].map((id, index) => node(id, index * 200)), edges: [edge] };
const grouped = groupNodes(plain, ['a', 'b'], 'G-AAAA');

describe('agrupar', () => {
  it('Dadas dos figuras, Entonces quedan en un grupo con código y nombre', () => {
    expect(grouped.groups).toEqual([{ id: 'G-AAAA', name: 'Grupo 1', nodeIds: ['a', 'b'] }]);
  });

  it('Dada una sola figura, Entonces no hay grupo', () => {
    expect(groupNodes(plain, ['a'], 'G-AAAA')).toBe(plain);
  });

  it('Dada una figura que ya estaba en otro grupo, Entonces pasa al nuevo y el que queda con una se deshace', () => {
    expect(groupNodes(grouped, ['b', 'c'], 'G-BBBB').groups).toEqual([{ id: 'G-BBBB', name: 'Grupo 2', nodeIds: ['b', 'c'] }]);
  });

  it('Dado un código ya usado, Entonces se busca otro', () => {
    const values = [0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5];
    const id = createGroupId(['G-2222'], () => values.shift()!);
    expect(id).toMatch(/^G-[2-9A-Z]{4}$/);
    expect(id).not.toBe('G-2222');
  });

  it('Dado un nombre vacío, Entonces el grupo conserva el suyo', () => {
    expect(renameGroup(grouped, 'G-AAAA', '  ')).toBe(grouped);
    expect(renameGroup(grouped, 'G-AAAA', ' Pagos ').groups[0]!.name).toBe('Pagos');
  });

  it('Al desagrupar, las figuras se quedan donde estaban', () => {
    expect(ungroup(grouped, ['G-AAAA'])).toEqual(plain);
  });
});

describe('elegir un grupo', () => {
  it('El primer clic toma el grupo entero; el siguiente, solo esa figura', () => {
    expect(clickedNodeIds(grouped, [], 'a')).toEqual(['a', 'b']);
    expect(clickedNodeIds(grouped, ['a', 'b'], 'a')).toEqual(['a']);
    expect(clickedNodeIds(grouped, ['a'], 'b')).toEqual(['b']);
    expect(clickedNodeIds(grouped, ['a', 'b'], 'c')).toEqual(['c']);
  });

  it('Un recuadro que toca parte de un grupo lo toma entero', () => {
    expect(withWholeGroups(grouped, ['b', 'c'])).toEqual(['b', 'c', 'a']);
  });

  it('Solo hay un grupo elegido si está justo ese', () => {
    expect(selectedGroup(grouped, ['b', 'a'])?.id).toBe('G-AAAA');
    expect(selectedGroup(grouped, ['a'])).toBeUndefined();
    expect(selectedGroup(grouped, ['a', 'b', 'c'])).toBeUndefined();
  });
});

describe('un grupo a lo largo de la edición', () => {
  it('Dado un grupo copiado entero, Entonces lo pegado es otro grupo con el mismo nombre y otro código', () => {
    let next = 0;
    const copied = copySelection(grouped, { nodeIds: ['a', 'b'], edgeIds: [] })!;
    const pasted = pasteClipboard(grouped, copied, { offset: { x: 24, y: 24 }, createId: () => `n${++next}` });
    expect(pasted.groups).toEqual([{ id: expect.not.stringMatching('G-AAAA'), name: 'Grupo 1', nodeIds: ['n1', 'n2'] }]);
    expect(copySelection(grouped, { nodeIds: ['a'], edgeIds: [] })!.groups).toEqual([]);
  });

  it('Al borrar una figura y dejar el grupo con una, el grupo se deshace, y deshacer lo devuelve', () => {
    const store = useDiagramStore.getState();
    store.openDiagram(grouped);
    store.removeElements({ nodeIds: ['a'], edgeIds: [] });
    expect(useDiagramStore.getState().diagram!.groups).toEqual([]);
    store.undo();
    expect(useDiagramStore.getState().diagram!.groups).toEqual(grouped.groups);
  });

  it('Si los dos extremos de una flecha se mueven juntos, sus vértices van con ellos; si se mueve uno, no', () => {
    const both = moveNodes(plain, [{ id: 'a', position: { x: 10, y: 20 } }, { id: 'b', position: { x: 210, y: 20 } }]);
    expect(both.edges[0]!.waypoints).toEqual([{ x: 60, y: 100 }]);
    expect(moveNodes(plain, [{ id: 'a', position: { x: 10, y: 20 } }]).edges[0]!.waypoints).toEqual(edge.waypoints);
  });
});

describe('guardar y abrir', () => {
  it('Un diagrama con grupos se abre igual', () => {
    expect(parseDiagram(JSON.parse(JSON.stringify(grouped)))).toEqual({ ok: true, diagram: grouped });
  });

  it('Un diagrama anterior a los grupos se abre sin ninguno', () => {
    const { groups: _groups, ...old } = grouped;
    expect(parseDiagram({ ...old, schemaVersion: 4 })).toMatchObject({ ok: true, diagram: { groups: [], schemaVersion: CURRENT_SCHEMA_VERSION } });
  });

  it('Los grupos dañados se descartan y el diagrama se abre', () => {
    const groups = [{ id: 'G-1', name: 'Bien', nodeIds: ['a', 'b', 'fantasma'] }, { id: 'G-2', name: 'Repite figuras', nodeIds: ['a', 'c'] }, { id: 7 }, null];
    expect(parseDiagram({ ...plain, groups })).toMatchObject({ ok: true, diagram: { groups: [{ id: 'G-1', nodeIds: ['a', 'b'] }] } });
  });
});

describe('comparar versiones con grupos', () => {
  it('Dado un grupo nuevo, Entonces cuenta como un cambio, y quitarlo también', () => {
    expect(diffDiagrams(plain, grouped).addedGroups).toEqual(grouped.groups);
    expect(diffDiagrams(grouped, plain).removedGroups).toEqual(grouped.groups);
    expect(diffSize(diffDiagrams(plain, grouped))).toBe(1);
  });

  it('Dado un grupo con otro nombre, Entonces es el mismo grupo cambiado', () => {
    const diff = diffDiagrams(grouped, renameGroup(grouped, 'G-AAAA', 'Pagos'));
    expect(diff.changedGroups.map(({ before, after }) => [before.name, after.name])).toEqual([['Grupo 1', 'Pagos']]);
    expect(diffSize(diff)).toBe(1);
  });
});
