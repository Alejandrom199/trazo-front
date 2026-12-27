/** Claves del catálogo del diagrama de despliegue. */
export const DeploymentArtifact = {
  node: 'node',
  device: 'device',
  executionEnvironment: 'executionEnvironment',
  artifact: 'artifact',
  note: 'note',
  awsRegion: 'awsRegion',
  awsVpc: 'awsVpc',
  awsSubnet: 'awsSubnet',
  awsRoute53: 'awsRoute53',
  awsCloudFront: 'awsCloudFront',
  awsLoadBalancer: 'awsLoadBalancer',
  awsApiGateway: 'awsApiGateway',
  awsEc2: 'awsEc2',
  awsEcs: 'awsEcs',
  awsLambda: 'awsLambda',
  awsS3: 'awsS3',
  awsRds: 'awsRds',
  awsDynamoDb: 'awsDynamoDb',
  awsElastiCache: 'awsElastiCache',
  awsSqs: 'awsSqs',
  awsSns: 'awsSns',
  awsCognito: 'awsCognito',
  awsCloudWatch: 'awsCloudWatch',
  communicationPath: 'communicationPath',
  cloudFlow: 'cloudFlow',
  deployment: 'deployment',
  annotationLink: 'annotationLink',
} as const;

const D = DeploymentArtifact;

/** Dónde puede vivir un artefacto: nodos, dispositivos y entornos de ejecución. */
export const HOST_TYPES: ReadonlySet<string> = new Set([D.node, D.device, D.executionEnvironment]);

/** Máquinas físicas o virtuales: se comunican entre sí por caminos de comunicación. */
export const MACHINE_TYPES: ReadonlySet<string> = new Set([D.node, D.device]);

/** Límites de la red de AWS: contienen servicios y otros límites. */
export const AWS_ZONE_TYPES: ReadonlySet<string> = new Set([D.awsRegion, D.awsVpc, D.awsSubnet]);

/** Servicios de AWS: cada uno es una pieza, no un contenedor. */
export const AWS_SERVICE_TYPES: ReadonlySet<string> = new Set([
  D.awsRoute53, D.awsCloudFront, D.awsLoadBalancer, D.awsApiGateway, D.awsEc2, D.awsEcs, D.awsLambda, D.awsS3, D.awsRds, D.awsDynamoDb, D.awsElastiCache, D.awsSqs, D.awsSns, D.awsCognito, D.awsCloudWatch,
]);

/** Servicios en los que se instala o se guarda un artefacto. */
export const AWS_DEPLOY_TARGETS: ReadonlySet<string> = new Set([D.awsEc2, D.awsEcs, D.awsLambda, D.awsS3, D.awsRds]);
