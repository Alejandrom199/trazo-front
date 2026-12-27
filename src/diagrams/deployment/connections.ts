import type { ConnectionResult, Diagram, DiagramEdge } from '@/core/model';
import { AWS_DEPLOY_TARGETS, AWS_SERVICE_TYPES, AWS_ZONE_TYPES, DeploymentArtifact as D, HOST_TYPES } from './artifactTypes';

const reject = (reason: string): ConnectionResult => ({ allowed: false, reason });

const isAws = (type: string) => AWS_SERVICE_TYPES.has(type) || AWS_ZONE_TYPES.has(type);

/**
 * El tipo de conexión se deduce de los extremos:
 *   máquina o entorno — máquina o entorno: camino de comunicación (en UML el entorno
 *     de ejecución también es un nodo: dos contenedores se comunican entre sí);
 *   pieza de AWS — otra, o una máquina: flujo, de quien pide a quien responde;
 *   artefacto → nodo, dispositivo, entorno o servicio que lo ejecuta o lo guarda: despliegue «deploy»;
 *   nota — cualquier cosa: anclaje.
 */
export function resolveDeploymentConnection(diagram: Diagram, sourceId: string, targetId: string): ConnectionResult {
  const source = diagram.nodes.find((node) => node.id === sourceId);
  const target = diagram.nodes.find((node) => node.id === targetId);
  if (!source || !target) return reject('Uno de los extremos ya no existe.');
  if (sourceId === targetId) return reject('Un elemento no se conecta consigo mismo.');
  if (alreadyConnected(diagram.edges, sourceId, targetId)) return reject('Estos elementos ya están conectados.');

  if (source.artifactType === D.note || target.artifactType === D.note) {
    return source.artifactType === target.artifactType ? reject('Una nota no se ancla a otra nota.') : { allowed: true, edgeType: D.annotationLink };
  }
  if (HOST_TYPES.has(source.artifactType) && HOST_TYPES.has(target.artifactType)) return { allowed: true, edgeType: D.communicationPath };
  if (source.artifactType === D.artifact && (HOST_TYPES.has(target.artifactType) || AWS_DEPLOY_TARGETS.has(target.artifactType))) return { allowed: true, edgeType: D.deployment };
  if (source.artifactType === D.artifact && isAws(target.artifactType)) return reject('Un artefacto se despliega en el servicio que lo ejecuta o lo guarda: EC2, ECS, Lambda, S3 o RDS.');
  if (target.artifactType === D.artifact && (HOST_TYPES.has(source.artifactType) || AWS_DEPLOY_TARGETS.has(source.artifactType))) {
    return reject('El despliegue va del artefacto hacia donde se instala: arrastra desde el artefacto.');
  }
  if (source.artifactType !== D.artifact && target.artifactType !== D.artifact) return { allowed: true, edgeType: D.cloudFlow };
  return reject('Une máquinas o entornos entre sí (camino de comunicación) o un artefacto con donde se instala («deploy»).');
}

function alreadyConnected(edges: DiagramEdge[], a: string, b: string): boolean {
  return edges.some((edge) => (edge.sourceId === a && edge.targetId === b) || (edge.sourceId === b && edge.targetId === a));
}

/** Un despliegue nuevo nace rotulado «deploy»; un camino, sin protocolo (se escribe después). */
export function initialDeploymentEdge(edgeType: string): Pick<DiagramEdge, 'label' | 'props'> {
  return { label: edgeType === D.deployment ? '«deploy»' : '', props: {} };
}
