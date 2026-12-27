import { describe, expect, it } from 'vitest';
import { allFramesBox, canvasView, compareWithPrevious, RETIRED_OPACITY } from '@/canvas/canvasFrames';
import { toFlowEdges, toFlowNodes } from '@/canvas/adapters';
import { atFrame, createDiagramFromTemplate, diffDiagrams, diffSize, readMovingDot, validateDiagram, type Diagram } from '@/core/model';
import { parseDiagram } from '@/core/persistence/diagramFormat';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from './index';

const registry = createRegistry();
registerDiagramModules(registry);

const animated = registry.list().flatMap((module) => module.templates.filter(({ diagram }) => diagram.frames.length > 0).map((template) => ({ module, template })));
const template = (id: string) => animated.find((entry) => entry.template.id === id)!.template;
const NOTHING = { nodeIds: [], edgeIds: [] };

describe('ejemplos con cuadros', () => {
  it('son la migración a AWS y el XOR', () => {
    expect(animated.map((entry) => entry.template.id).sort()).toEqual(['deployment.aws-migration', 'neural.xor']);
  });

  it.each(animated.map((entry) => [entry.template.id, entry] as const))('%s: se abre en el primer cuadro, todos tienen nota y ninguno da avisos', (_id, { module, template: { diagram } }) => {
    expect(diagram.frames[0]!.content).toBeNull();
    for (const frame of diagram.frames) {
      expect(frame.note, frame.name).not.toBe('');
      expect(validateDiagram(atFrame(diagram, frame.id), module.rules), frame.name).toEqual([]);
    }
  });

  it.each(animated.map((entry) => [entry.template.id, entry.template] as const))('%s: se guarda y se vuelve a leer igual', (_id, entry) => {
    const diagram = createDiagramFromTemplate(entry);
    expect(parseDiagram(JSON.parse(JSON.stringify(diagram)))).toEqual({ ok: true, diagram });
  });
});

describe('comparar AS IS con TO BE', () => {
  const asIs = template('deployment.aws-migration').diagram;
  const toBe = atFrame(asIs, asIs.frames[1]!.id);
  const nameOf = (diagram: Diagram, id: string) => diagram.nodes.find((node) => node.id === id)?.label;

  it('el primer cuadro no tiene con qué compararse', () => {
    expect(compareWithPrevious(asIs)).toBeNull();
    expect(canvasView(asIs, null, true)).toMatchObject({ drawn: asIs, live: asIs });
  });

  it('marca lo nuevo, lo que cambia y lo que se retira; lo retirado se ve atenuado y no se edita', () => {
    const { drawn, live, marks, opacity, ghostIds } = canvasView(toBe, null, true);
    const marked = (mark: string) => drawn.nodes.filter((node) => marks.get(node.id) === mark).map((node) => node.label);
    expect(live).toBe(toBe);
    expect(marked('removed')).toEqual(['Servidor web', 'Servidor de base de datos']);
    expect(marked('changed')).toEqual(['tienda.war', 'tienda.sql']);
    expect(marked('added')).toContain('Balanceador');
    expect(marked('added')).not.toContain('Navegador del cliente');
    expect([...ghostIds].map((id) => nameOf(drawn, id)).filter(Boolean)).toEqual(['Servidor web', 'Servidor de base de datos']);
    expect([...ghostIds].every((id) => opacity.get(id) === RETIRED_OPACITY)).toBe(true);

    const module = registry.get('deployment')!;
    const view = canvasView(toBe, null, true);
    const nodes = toFlowNodes(view.drawn, module, NOTHING, undefined, undefined, view);
    const server = nodes.find((node) => ghostIds.has(node.id))!;
    expect(server).toMatchObject({ draggable: false, selectable: false, connectable: false });
    expect(server.className).toContain('trazo-difference-removed');
    const edges = toFlowEdges(view.drawn, module, NOTHING, undefined, undefined, view);
    expect(edges.filter((edge) => ghostIds.has(edge.id))).toHaveLength(2);
  });

  it('sin comparar se dibuja solo el cuadro a la vista', () => {
    const view = canvasView(toBe, null, false);
    expect(view.drawn).toBe(toBe);
    expect(view.marks.size + view.ghostIds.size).toBe(0);
  });

  it('el encuadre abarca lo de los dos cuadros', () => {
    expect(allFramesBox(asIs)).toEqual(allFramesBox(toBe));
  });

  it('dos versiones se comparan por lo que se ve, y dicen si cambiaron los cuadros', () => {
    expect(diffSize(diffDiagrams(asIs, asIs))).toBe(0);
    expect(diffDiagrams({ ...asIs, frames: [] }, asIs).framesChanged).toBe(true);
  });
});

describe('XOR animado', () => {
  const { diagram } = template('neural.xor');
  /** Por dónde va el punto en un cuadro: «x1>A» hacia la punta, «A<sal» de vuelta. */
  const moving = (name: string) => {
    const shown = atFrame(diagram, diagram.frames.find((frame) => frame.name.startsWith(name))!.id);
    const label = (id: string) => shown.nodes.find((node) => node.id === id)!.label;
    return shown.edges.filter(readMovingDot).map((edge) => `${label(edge.sourceId)}${readMovingDot(edge) === 'forward' ? '>' : '<'}${label(edge.targetId)}`).sort();
  };

  it('el punto avanza en la ida, vuelve por las mismas flechas en el error, y al final está quieto', () => {
    expect(moving('1.1')).toEqual(['x1>A', 'x2>A']);
    expect(moving('1.5')).toEqual(['A>sal', 'B>sal']);
    expect(moving('3.2')).toEqual(['A<sal', 'B<sal']);
    expect(moving('3.5')).toEqual(['x1<A', 'x2<A']);
    expect(moving('Entrenada')).toEqual([]);
  });

  it('las figuras no se mueven de un cuadro a otro: solo cambia lo que valen', () => {
    const places = diagram.frames.map((frame) => atFrame(diagram, frame.id).nodes.map(({ id, position }) => ({ id, position })));
    for (const place of places) expect(place).toEqual(places[0]);
  });
});
