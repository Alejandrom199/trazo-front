import { umlKindOf, type ArtifactDefinition, type DiagramNode } from '@/core/model';
import type { CSSProperties } from 'react';
import type { ArtifactNodeProps, BorrowedToolGroup, DiagramModule, EdgeKind, NodeKind } from '@/core/registry';
import { letterSpacing, spacingStyle } from '@/diagrams/shared/letterSpacing';
import { chosenStroke, fillColor, shapeFill, shapeStroke } from './properties';

/** Las herramientas de otro diagrama, listas para usarse en el libre. */
export interface BorrowedCatalog {
  group: BorrowedToolGroup;
  artifacts: ArtifactDefinition[];
  nodeKinds: Record<string, NodeKind>;
  edgeKinds: Record<string, EdgeKind>;
}

/**
 * Toma las figuras y conexiones de un módulo. Cada una lleva el tipo de diagrama
 * delante («class.interface») porque varios módulos usan la misma clave. Se dejan
 * fuera los detalles secundarios (notas y sus anclajes): todos los diagramas
 * traen los mismos y el libre ya tiene los suyos.
 */
export function borrowTools(module: DiagramModule): BorrowedCatalog {
  const keyOf = (type: string) => `${module.diagramType}.${type}`;
  const isSecondary = (type: string) => (module.nodeKinds[type] ?? module.edgeKinds[type])?.secondaryDetail ?? false;
  const originals = module.artifacts.filter((artifact) => !isSecondary(artifact.type));
  const taken = new Set(originals.map((artifact) => artifact.type));
  const pick = <T, R>(kinds: Record<string, T>, convert: (kind: T, type: string) => R): Record<string, R> =>
    Object.fromEntries(Object.entries(kinds).filter(([type]) => taken.has(type)).map(([type, kind]) => [keyOf(type), convert(kind, type)]));

  return {
    group: {
      diagramType: module.diagramType,
      title: umlKindOf(module.diagramType)?.name ?? module.displayName,
      tools: originals.map(({ type }) => ({ type: keyOf(type), originalType: type })),
    },
    artifacts: originals.map((artifact) => ({
      ...artifact,
      type: keyOf(artifact.type),
      diagramType: 'free',
      relatedArtifacts: artifact.relatedArtifacts.filter((type) => taken.has(type)).map(keyOf),
    })),
    nodeKinds: pick(module.nodeKinds, (kind, type) => freeNode(kind, type, keyOf)),
    edgeKinds: pick(module.edgeKinds, freeEdge),
  };
}

/** Se ve igual que en su diagrama, pero sin las ataduras que solo tienen sentido allí. */
function freeNode(kind: NodeKind, originalType: string, keyOf: (type: string) => string): NodeKind {
  const Original = kind.component;
  return {
    ...kind,
    // Algunas figuras se dibujan según su tipo (p. ej. alt / opt / loop): reciben el original.
    component: (props: ArtifactNodeProps) => (
      <div className="contents" style={{ ...shapeColors(props.node), ...spacingStyle(props.node) }}>
        <Original {...props} node={{ ...props.node, artifactType: originalType }} />
      </div>
    ),
    properties: [...kind.properties, shapeFill, shapeStroke, ...(kind.hasLabel ? [letterSpacing] : [])],
    nestsOnlyIn: kind.nestsOnlyIn?.map(keyOf),
    // Una línea de vida se mueve en cualquier dirección, no solo por su fila.
    dragAxis: undefined,
    // La ficha de caso de uso pertenece a los diagramas de casos de uso del proyecto.
    specSheet: undefined,
  };
}

/** Las figuras de los demás diagramas se pintan con las variables del tema: aquí se les cambian por los colores elegidos. */
function shapeColors(node: DiagramNode): CSSProperties {
  const stroke = chosenStroke(node);
  return {
    '--color-shape-fill': shapeFill.defaultValue === (node.props[shapeFill.key] ?? shapeFill.defaultValue) ? undefined : fillColor(node),
    // El de acento es el del contorno al seleccionarla: así el color elegido se ve al momento.
    ...(stroke ? { '--color-shape-stroke': stroke, '--color-accent': stroke } : {}),
  } as CSSProperties;
}

/** Toda conexión admite un texto cualquiera: al cambiarla de tipo no se pierde lo escrito. */
function freeEdge(kind: EdgeKind): EdgeKind {
  return { ...kind, text: 'label', textCaption: kind.textCaption ?? (kind.text === 'guard' ? 'Guarda' : 'Texto') };
}
