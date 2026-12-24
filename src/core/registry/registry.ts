import { LOOSE_END_TYPE, type DiagramType } from '@/core/model';
import type { DiagramModule } from './diagramModule';

export interface DiagramRegistry {
  register: (module: DiagramModule) => void;
  /** Lanza si el tipo no está registrado: es un error de programación, no de usuario. */
  get: (diagramType: DiagramType) => DiagramModule;
  has: (diagramType: DiagramType) => boolean;
  list: () => DiagramModule[];
}

/**
 * Crea un registro independiente. La app usa la instancia `diagramRegistry`;
 * las pruebas crean el suyo para no compartir estado entre casos.
 */
export function createRegistry(): DiagramRegistry {
  const modules = new Map<DiagramType, DiagramModule>();

  return {
    register(module) {
      if (modules.has(module.diagramType)) {
        throw new Error(`El módulo "${module.diagramType}" ya está registrado.`);
      }
      assertModuleIsConsistent(module);
      modules.set(module.diagramType, module);
    },
    get(diagramType) {
      const module = modules.get(diagramType);
      if (!module) {
        throw new Error(`No hay módulo registrado para "${diagramType}".`);
      }
      return module;
    },
    has: (diagramType) => modules.has(diagramType),
    list: () => [...modules.values()],
  };
}

/** Falla al arrancar si el módulo trae datos incoherentes, en vez de fallar luego en la UI. */
function assertModuleIsConsistent(module: DiagramModule): void {
  const seenTypes = new Set<string>();

  for (const artifact of module.artifacts) {
    if (artifact.diagramType !== module.diagramType) {
      throw new Error(
        `El artefacto "${artifact.type}" declara diagramType "${artifact.diagramType}" ` +
          `pero pertenece al módulo "${module.diagramType}".`,
      );
    }
    if (seenTypes.has(artifact.type)) {
      throw new Error(`Artefacto duplicado "${artifact.type}" en el módulo "${module.diagramType}".`);
    }
    seenTypes.add(artifact.type);
  }

  const visualTypes = [...Object.keys(module.nodeKinds), ...Object.keys(module.edgeKinds)];
  for (const artifactType of visualTypes) {
    // La punta suelta de una flecha se dibuja, pero no es un artefacto que se elija ni se explique.
    if (artifactType !== LOOSE_END_TYPE && !seenTypes.has(artifactType)) {
      throw new Error(
        `Hay un componente visual para "${artifactType}" pero no existe en el catálogo de "${module.diagramType}".`,
      );
    }
  }

  for (const artifact of module.artifacts) {
    for (const related of artifact.relatedArtifacts) {
      if (!seenTypes.has(related)) {
        throw new Error(`El artefacto "${artifact.type}" se relaciona con "${related}", que no existe.`);
      }
    }
  }

  for (const step of module.guide.howToRead) {
    const unknown = step.artifactTypes.find((type) => !seenTypes.has(type));
    if (unknown) {
      throw new Error(`El paso de la guía "${step.title}" menciona el artefacto inexistente "${unknown}".`);
    }
  }

  for (const template of module.templates) {
    const usedTypes = [
      ...template.learningGoals,
      ...template.diagram.nodes.map((node) => node.artifactType),
      ...template.diagram.edges.map((edge) => edge.artifactType),
    ];
    const unknown = usedTypes.find((type) => !seenTypes.has(type));
    if (template.diagramType !== module.diagramType || unknown) {
      throw new Error(
        `La plantilla "${template.id}" no es coherente con el módulo "${module.diagramType}"` +
          (unknown ? `: usa el artefacto inexistente "${unknown}".` : '.'),
      );
    }
  }
}

/** Registro único que usa la aplicación. */
export const diagramRegistry = createRegistry();
