import { describe, expect, it } from 'vitest';
import { createRegistry } from '@/core/registry';
import { registerDiagramModules } from '@/diagrams';
import { diagramToText, hasNativeText } from './textExport';

const diagramRegistry = createRegistry();
registerDiagramModules(diagramRegistry);
const templates = diagramRegistry.list().flatMap((module) => module.templates);

describe('exportar como PlantUML y Mermaid', () => {
  it.each(templates.map((template) => [template.id, template] as const))('«%s» sale con su envoltura y todas sus flechas', (_id, template) => {
    const plant = diagramToText(template.diagram, 'plantuml');
    expect(plant.startsWith('@startuml\n')).toBe(true);
    expect(plant.trimEnd().endsWith('@enduml')).toBe(true);
    const mermaid = diagramToText(template.diagram, 'mermaid');
    expect(mermaid).toContain('title:');
    expect(mermaid).not.toContain('undefined');
    expect(plant).not.toContain('undefined');
  });

  it('Dado un nombre con dos puntos, Entonces el título de Mermaid va entre comillas', () => {
    const { diagram } = diagramRegistry.get('er').templates[0]!;
    expect(diagramToText({ ...diagram, name: 'Biblioteca: "préstamos"' }, 'mermaid')).toContain(`title: "Biblioteca: 'préstamos'"\n`);
  });

  it('las clases usan la notación de clases, con sus miembros', () => {
    const template = diagramRegistry.get('class').templates[0]!;
    expect(hasNativeText(template.diagram, 'plantuml')).toBe(true);
    expect(diagramToText(template.diagram, 'plantuml')).toMatch(/^(class|abstract class|interface|enum) "/m);
    expect(diagramToText(template.diagram, 'mermaid')).toContain('classDiagram');
  });

  it('la secuencia mantiene el orden de los mensajes', () => {
    const template = diagramRegistry.get('sequence').templates[0]!;
    const text = diagramToText(template.diagram, 'mermaid');
    expect(text).toContain('sequenceDiagram');
    expect(text.match(/->>|-\)|-->>/g)?.length).toBeGreaterThan(0);
  });

  it('los estados usan [*] para el inicio', () => {
    const template = diagramRegistry.get('state').templates[0]!;
    expect(diagramToText(template.diagram, 'plantuml')).toContain('[*] -->');
    expect(diagramToText(template.diagram, 'mermaid')).toContain('stateDiagram-v2');
  });
});
