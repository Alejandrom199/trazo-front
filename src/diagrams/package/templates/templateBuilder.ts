import { DEFAULT_EDGE_SHAPE, type Position, type Size } from '@/core/model';
import { createTemplateDraft } from '@/diagrams/shared/templateDraft';
import { PackageArtifact as P } from '../artifactTypes';
import { initialPackageEdge, resolvePackageConnection } from '../connections';
import { packageNodeKinds } from '../nodeKinds';

export type { TemplateInfo } from '@/diagrams/shared/templateDraft';

interface ConnectOptions {
  /** «import» o «access» en lugar de una dependencia simple. */
  as?: typeof P.packageImport | typeof P.packageAccess;
  label?: string;
  waypoints?: Position[];
}

/**
 * Ayuda a escribir plantillas de paquetes. Lo de primer nivel va en coordenadas
 * del lienzo; lo que va dentro de un paquete, relativo a él. Cada conexión pasa
 * por la misma regla que usa el editor.
 */
export function createPackageTemplateBuilder() {
  const draft = createTemplateDraft('package', packageNodeKinds, 'p');
  const nextId = draft.nextId;

  function add(artifactType: string, label: string, position: Position, size?: Size, parentId: string | null = null): string {
    return draft.node(artifactType, label, position, { size, parentId });
  }

  return {
    pkg: (label: string, position: Position, size: Size, inside: string | null = null) => add(P.package, label, position, size, inside),
    element: (label: string, position: Position, inside: string | null = null, width?: number) => add(P.element, label, position, width ? { width, height: 50 } : undefined, inside),
    note: (label: string, position: Position, size?: Size) => add(P.note, label, position, size),

    connect(sourceId: string, targetId: string, options: ConnectOptions = {}): void {
      const result = { edgeType: draft.resolve(resolvePackageConnection, sourceId, targetId) };
      const edgeType = result.edgeType === P.dependency && options.as ? options.as : result.edgeType;
      const initial = initialPackageEdge(edgeType);
      draft.edge({
        id: nextId(),
        artifactType: edgeType,
        sourceId,
        targetId,
        guard: null,
        ...DEFAULT_EDGE_SHAPE,
        waypoints: options.waypoints ?? [],
        ...initial,
        label: options.label ?? initial.label,
      });
    },

    build: draft.build,
  };
}
