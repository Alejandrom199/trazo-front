import { describe, expect, it } from 'vitest';
import { enumerateScenarios } from '@/core/model';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { stateWalkthrough as engine } from './walkthrough';

const registry = createRegistry();
registerDiagramModules(registry);
const templates = registry.get('state').templates;
const loan = templates.find((template) => template.name === 'Préstamo de un libro')!.diagram;
const byName = (name: string) => loan.nodes.find((node) => node.label === name)!.id;
const edgeLabeled = (label: string) => loan.edges.find((edge) => edge.label === label)!.id;

describe('simulador de máquinas de estados', () => {
  it('Dado el préstamo, Entonces empieza en «Solicitado» esperando un evento', () => {
    const state = engine.start(loan);
    expect(state.status).toBe('choice');
    expect(state.choice?.nodeId).toBe(byName('Solicitado'));
    expect(state.choice?.options.map((option) => option.label)).toEqual(['aprobar → «Activo»', 'rechazar → el final']);
  });

  it('Dados los eventos aprobar y devolver, Entonces pasa por Activo y Devuelto y termina solo', () => {
    let state = engine.start(loan);
    state = engine.step(loan, state, edgeLabeled('aprobar'));
    expect(state.choice?.nodeId).toBe(byName('Activo'));
    state = engine.step(loan, state, edgeLabeled('devolver'));
    expect(state.status).toBe('finished');
    expect(state.visitedNodeIds).toContain(byName('Devuelto'));
    expect(state.log.at(-1)?.tone).toBe('end');
  });

  it('Dado un evento que no sale del estado actual, Entonces no avanza', () => {
    const state = engine.start(loan);
    expect(engine.step(loan, state, edgeLabeled('devolver')).choice?.nodeId).toBe(byName('Solicitado'));
  });

  it.each(templates.map((template) => [template.name, template.diagram] as const))('«%s»: se recorre entero sin trabarse', (_name, diagram) => {
    expect(engine.start(diagram).status).toBe('choice');
    // Las máquinas cíclicas (sin final) no tienen caminos que terminen; las demás, sí.
    const { scenarios } = enumerateScenarios(engine, diagram, () => null);
    if (diagram.nodes.some((node) => node.artifactType === 'finalState' && !node.parentId)) expect(scenarios.length).toBeGreaterThan(0);
    expect(scenarios.filter((scenario) => scenario.final.status === 'stuck').map((scenario) => scenario.final.log.at(-1)?.text)).toEqual([]);
  });
});
