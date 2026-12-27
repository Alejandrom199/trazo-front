import type { EdgeKind, NodeKind } from '@/core/registry';
import { NoteShape } from '@/diagrams/shared/NoteShape';
import { AWS_SERVICE_TYPES, DeploymentArtifact as D } from './artifactTypes';
import { AWS_SERVICES } from './aws';
import { AwsRegionShape, AwsServiceShape, AwsSubnetShape, AwsVpcShape } from './nodes/AwsShapes';
import { ArtifactShape, CUBE_DEPTH, DeviceShape, ExecutionEnvironmentShape, NodeShape } from './nodes/DeploymentShapes';
import { subnetAccess } from './properties';

const base: Omit<NodeKind, 'component' | 'defaultSize'> = {
  defaultLabel: '',
  defaultProps: {},
  hasLabel: true,
  resizable: true,
  isContainer: false,
  connectable: true,
  properties: [],
};

/**
 * Máquinas y entornos: contenedores (dentro van artefactos y entornos) que no se
 * pegan a sus vecinos. El entorno de ejecución, además, va dentro de una máquina.
 */
// edgeInsets: las flechas llegan a la cara frontal del cubo, no a sus caras de arriba y de la derecha.
const host = { ...base, isContainer: true, magnetic: false, previewSize: { width: 120, height: 84 }, edgeInsets: { top: CUBE_DEPTH, right: CUBE_DEPTH } };

/** Límites de AWS: cada uno entra en el que lo contiene en la realidad. */
const zone = { ...base, isContainer: true, magnetic: false, previewSize: { width: 120, height: 84 } };

const awsNodeKinds: Record<string, NodeKind> = {
  [D.awsRegion]: { ...zone, component: AwsRegionShape, defaultSize: { width: 560, height: 380 }, defaultLabel: 'Región us-east-1' },
  [D.awsVpc]: { ...zone, component: AwsVpcShape, defaultSize: { width: 480, height: 300 }, defaultLabel: 'VPC', nestable: true, nestsOnlyIn: [D.awsRegion] },
  [D.awsSubnet]: {
    ...zone,
    component: AwsSubnetShape,
    defaultSize: { width: 200, height: 220 },
    defaultLabel: 'Subred',
    nestable: true,
    nestsOnlyIn: [D.awsVpc],
    properties: [subnetAccess],
    defaultProps: { [subnetAccess.key]: subnetAccess.defaultValue },
  },
  ...Object.fromEntries(
    [...AWS_SERVICE_TYPES].map((type) => [type, { ...base, component: AwsServiceShape, defaultSize: { width: 130, height: 100 }, defaultLabel: AWS_SERVICES[type]!.service, previewSize: { width: 44, height: 30 } }]),
  ),
};

export const deploymentNodeKinds: Record<string, NodeKind> = {
  [D.node]: { ...host, component: NodeShape, defaultSize: { width: 300, height: 200 }, defaultLabel: 'Servidor' },
  [D.device]: { ...host, component: DeviceShape, defaultSize: { width: 240, height: 170 }, defaultLabel: 'Dispositivo' },
  [D.executionEnvironment]: {
    ...host,
    component: ExecutionEnvironmentShape,
    defaultSize: { width: 220, height: 140 },
    defaultLabel: 'Entorno',
    nestable: true,
  },
  [D.artifact]: { ...base, component: ArtifactShape, defaultSize: { width: 150, height: 60 }, defaultLabel: 'app.jar', labelCaption: 'Nombre del archivo' },
  ...awsNodeKinds,
  [D.note]: { ...base, component: NoteShape, defaultSize: { width: 170, height: 80 }, defaultLabel: 'Comentario', secondaryDetail: true },
};

export const deploymentEdgeKinds: Record<string, EdgeKind> = {
  [D.communicationPath]: { dashed: false, arrow: null, text: 'label', textCaption: 'Protocolo' },
  [D.cloudFlow]: { dashed: false, arrow: 'filled', text: 'label', textCaption: 'Qué viaja o protocolo' },
  [D.deployment]: { dashed: true, arrow: 'open', text: 'label', textCaption: 'Estereotipo' },
  [D.annotationLink]: { dashed: true, arrow: null, text: null, secondaryDetail: true },
};
