import type { ArtifactDefinition, DiagramType } from '@/core/model';
import type { DiagramModule } from './diagramModule';

/**
 * Consultas sobre las herramientas que un módulo toma de otros diagramas
 * (DiagramModule.borrowedTools). En un módulo sin herramientas ajenas, todo es propio.
 */

export interface ArtifactsByOrigin {
  own: ArtifactDefinition[];
  /** Un grupo por diagrama de origen, solo los que tienen algún artefacto de la lista. */
  borrowed: { diagramType: DiagramType; title: string; artifacts: ArtifactDefinition[] }[];
}

/** Separa una lista de artefactos del módulo en propios y tomados de cada diagrama. */
export function groupByOrigin(module: DiagramModule, artifacts: readonly ArtifactDefinition[]): ArtifactsByOrigin {
  const groups = module.borrowedTools ?? [];
  const borrowedTypes = new Set(groups.flatMap((group) => group.tools.map((tool) => tool.type)));
  return {
    own: artifacts.filter((artifact) => !borrowedTypes.has(artifact.type)),
    borrowed: groups
      .map(({ diagramType, title, tools }) => {
        const types = new Set(tools.map((tool) => tool.type));
        return { diagramType, title, artifacts: artifacts.filter((artifact) => types.has(artifact.type)) };
      })
      .filter((group) => group.artifacts.length > 0),
  };
}

/** De qué diagrama viene un artefacto y cómo se llama allí; si es propio, él mismo. */
export function originOf(module: DiagramModule, artifactType: string): { diagramType: DiagramType; artifactType: string; title: string | null } {
  for (const { diagramType, title, tools } of module.borrowedTools ?? []) {
    const tool = tools.find((candidate) => candidate.type === artifactType);
    if (tool) return { diagramType, artifactType: tool.originalType, title };
  }
  return { diagramType: module.diagramType, artifactType, title: null };
}

/** El módulo con solo su catálogo propio: Aprender explica cada herramienta ajena en la guía de su diagrama. */
export function withOwnArtifacts(module: DiagramModule): DiagramModule {
  return module.borrowedTools ? { ...module, artifacts: groupByOrigin(module, module.artifacts).own } : module;
}
