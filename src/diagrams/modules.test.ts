import { describe, expect, it } from 'vitest';
import { LOOSE_END_TYPE, UML_DIAGRAMS, umlKindOf, validateDiagram } from '@/core/model';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '.';

const registry = createRegistry();
registerDiagramModules(registry);

describe('todos los módulos', () => {
  it.each(registry.list())('$displayName: todo artefacto se puede redimensionar desde sus bordes', (module) => {
    const fixed = Object.entries(module.nodeKinds).filter(([, kind]) => !kind.resizable).map(([type]) => type);
    // La punta suelta de una flecha es un punto, no un artefacto.
    expect(fixed.filter((type) => type !== LOOSE_END_TYPE)).toEqual([]);
  });

  // El diagrama libre no enseña una notación: le basta un ejemplo por dificultad.
  it.each(registry.list())('$displayName: tiene suficientes ejemplos, de distintas dificultades', (module) => {
    expect(module.templates.length).toBeGreaterThanOrEqual(module.diagramType === 'free' ? 3 : 6);
    expect(new Set(module.templates.map((template) => template.difficulty)).size).toBe(3);
  });
});

describe('ejemplos', () => {
  const examples = registry.list().flatMap((module) => module.templates.map((template) => ({ name: `${module.displayName}: ${template.name}`, module, template })));

  // Un ejemplo enseña la notación: no puede salir con avisos de la propia app.
  it.each(examples)('$name: cumple las reglas de su tipo', ({ module, template }) => {
    expect(validateDiagram(template.diagram, module.rules).map((issue) => issue.message)).toEqual([]);
  });
});

describe('clasificación UML', () => {
  it('Dado UML 2.5, Entonces hay 14 diagramas: 7 de estructura y 7 de comportamiento (4 de interacción); el MER y la red neuronal van aparte', () => {
    expect(UML_DIAGRAMS.filter((kind) => kind.family === 'data').map((kind) => kind.diagramType)).toEqual(['er']);
    expect(UML_DIAGRAMS.filter((kind) => kind.family === 'ai').map((kind) => kind.diagramType)).toEqual(['neural']);
    expect(UML_DIAGRAMS.filter((kind) => kind.family === 'structure')).toHaveLength(7);
    expect(UML_DIAGRAMS.filter((kind) => kind.family === 'behavior')).toHaveLength(7);
    expect(UML_DIAGRAMS.filter((kind) => kind.interaction)).toHaveLength(4);
  });

  it.each(registry.list())('$displayName: está en la clasificación', (module) => {
    expect(umlKindOf(module.diagramType)).toBeDefined();
  });
});
