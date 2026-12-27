import type { ArtifactHome, ArtifactPlace, HowTo, HowToPath } from '@/core/registry';
import { DeploymentArtifact as D } from './artifactTypes';
import { subnetAccess } from './properties';

/**
 * Cómo se hace un diagrama de despliegue. El orden de las piezas se escribe solo aquí: de este
 * archivo lo toman los pasos de la tira de cuadros, «Antes va / Después va» y la regla que avisa
 * de una flecha al revés.
 */

const awsPath: HowToPath = {
  id: 'aws',
  name: 'En AWS',
  steps: [
    { title: 'Quién lo usa', why: 'Empieza por quien hace la petición: un navegador, un teléfono. Sin él no se sabe por dónde se entra.', artifactTypes: [D.device] },
    {
      title: 'Los límites',
      why: 'Dibuja la región y, dentro, la red (VPC) con sus subredes. Van antes que los servicios porque el lugar de cada uno decide quién puede alcanzarlo.',
      artifactTypes: [D.awsRegion, D.awsVpc, D.awsSubnet],
    },
    {
      title: 'La puerta de entrada',
      why: 'Lo primero que toca la petición al llegar. Es lo único que internet debe alcanzar: lo demás queda detrás.',
      artifactTypes: [D.awsRoute53, D.awsCloudFront, D.awsLoadBalancer, D.awsApiGateway, D.awsCognito],
    },
    { title: 'Lo que ejecuta tu código', why: 'Detrás de la puerta va quien hace el trabajo. Elige uno según cuánto quieras administrar: EC2, ECS o Lambda.', artifactTypes: [D.awsEc2, D.awsEcs, D.awsLambda] },
    { title: 'Los datos', why: 'Van al final del camino: solo les habla tu código, nunca el navegador.', artifactTypes: [D.awsRds, D.awsDynamoDb, D.awsElastiCache, D.awsS3] },
    { title: 'Lo que puede esperar', why: 'Correos, facturas y avisos salen del camino principal, para que el usuario no espere por ellos.', artifactTypes: [D.awsSqs, D.awsSns, D.awsCloudWatch], optional: true },
    { title: 'Lo que instalas', why: 'El archivo de tu programa, unido con «deploy» al servicio que lo ejecuta o lo guarda.', artifactTypes: [D.artifact, D.deployment], optional: true },
    { title: 'Las flechas', why: 'Con todo en su sitio, une de quien pide a quien responde y escribe qué viaja: HTTPS, SQL, «crear pedido».', artifactTypes: [D.cloudFlow, D.communicationPath] },
  ],
};

const ownServersPath: HowToPath = {
  id: 'servers',
  name: 'En servidores propios',
  steps: [
    { title: 'Quién lo usa', why: 'Empieza por el equipo de quien usa el sistema: un computador, un teléfono.', artifactTypes: [D.device] },
    { title: 'Las máquinas', why: 'Una por cada servidor que exista de verdad. Lo que se instala va dentro, así que primero van ellas.', artifactTypes: [D.node] },
    { title: 'Las plataformas', why: 'Dentro de la máquina, lo que hace falta para que el programa corra: Docker, la JVM, un servidor web.', artifactTypes: [D.executionEnvironment], optional: true },
    { title: 'Lo que instalas', why: 'El archivo concreto que se copia, dentro de donde corre. Sin él, el diagrama no dice qué hace cada máquina.', artifactTypes: [D.artifact, D.deployment] },
    { title: 'La red', why: 'Une las máquinas que se hablan y escribe el protocolo: de él salen los puertos que hay que abrir.', artifactTypes: [D.communicationPath] },
  ],
};

const REGION: ArtifactHome = { type: D.awsRegion };
const PUBLIC_SUBNET: ArtifactHome = { type: D.awsSubnet, props: { [subnetAccess.key]: 'public' } };
const PRIVATE_SUBNET: ArtifactHome = { type: D.awsSubnet, props: { [subnetAccess.key]: 'private' } };

const IN_REGION = 'Dentro de la región, fuera de la VPC';
const OUTSIDE = 'Fuera de la región: es global';
const IN_PRIVATE = 'En la subred privada';

const places: Record<string, ArtifactPlace> = {
  [D.device]: {
    before: [],
    after: [D.node, D.awsRoute53, D.awsCloudFront, D.awsLoadBalancer, D.awsApiGateway],
    why: 'Toda petición nace en alguien: por eso va primero, a la izquierda.',
    home: null,
  },
  [D.node]: { before: [D.device, D.node], after: [D.executionEnvironment, D.artifact, D.node], why: 'Recibe lo que pide el dispositivo y contiene lo que se instala.', home: null },
  [D.executionEnvironment]: { where: 'Dentro de una máquina', before: [D.node], after: [D.artifact], why: 'Corre sobre la máquina y sostiene al programa: queda entre los dos.' },
  [D.artifact]: {
    where: 'Dentro de donde corre, o unido con «deploy»',
    before: [D.executionEnvironment, D.node, D.awsEc2, D.awsEcs, D.awsLambda],
    after: [],
    why: 'Primero tiene que existir el lugar donde se instala.',
  },

  [D.awsRegion]: { where: 'Por fuera de todo lo que vive en AWS', before: [D.device], after: [D.awsVpc, D.awsS3, D.awsApiGateway], why: 'Es el límite de afuera: lo demás se dibuja dentro.', home: null, isBoundary: true },
  [D.awsVpc]: { where: 'Dentro de la región', before: [D.awsRegion], after: [D.awsSubnet], why: 'La red se crea dentro de una región y después se divide en subredes.', home: REGION, isBoundary: true },
  [D.awsSubnet]: {
    where: 'Dentro de la VPC',
    before: [D.awsVpc],
    after: [D.awsLoadBalancer, D.awsEcs, D.awsEc2, D.awsRds],
    why: 'La pública recibe al balanceador; la privada guarda la aplicación y los datos.',
    home: { type: D.awsVpc },
    isBoundary: true,
    // La primera recibe a los usuarios; las siguientes guardan lo demás.
    initial: (others) => {
      const isPublic = !others.some((subnet) => subnet.props[subnetAccess.key] === 'public');
      return { label: isPublic ? 'Subred pública' : 'Subred privada', props: { [subnetAccess.key]: isPublic ? 'public' : 'private' } };
    },
  },

  [D.awsRoute53]: { where: OUTSIDE, before: [D.device], after: [D.awsCloudFront, D.awsLoadBalancer, D.awsApiGateway], why: 'El navegador pregunta primero a qué dirección ir; después llama a la puerta de entrada.', home: null },
  [D.awsCloudFront]: {
    where: OUTSIDE,
    before: [D.device, D.awsRoute53],
    after: [D.awsS3, D.awsLoadBalancer, D.awsApiGateway],
    why: 'Responde cerca del usuario y solo va más adentro si no tiene la copia: por eso queda delante.',
    home: null,
  },
  [D.awsLoadBalancer]: {
    where: 'En la subred pública',
    before: [D.device, D.awsRoute53, D.awsCloudFront],
    after: [D.awsEcs, D.awsEc2],
    why: 'Reparte entre las copias de la aplicación, así que va justo antes de ellas.',
    home: PUBLIC_SUBNET,
  },
  [D.awsApiGateway]: {
    where: IN_REGION,
    before: [D.device, D.awsRoute53, D.awsCloudFront],
    after: [D.awsCognito, D.awsLambda],
    why: 'Revisa el permiso y pasa la petición a la función: va entre el usuario y Lambda.',
    home: REGION,
  },
  [D.awsCognito]: { where: IN_REGION, before: [D.awsApiGateway], after: [], why: 'La puerta de entrada le pregunta si la sesión es válida antes de dejar pasar.', home: REGION },

  [D.awsEc2]: {
    where: IN_PRIVATE,
    before: [D.awsLoadBalancer],
    after: [D.awsRds, D.awsElastiCache, D.awsS3, D.awsSqs, D.artifact],
    why: 'Recibe del balanceador y pide a los datos. En la subred privada no queda expuesto.',
    home: PRIVATE_SUBNET,
  },
  [D.awsEcs]: {
    where: IN_PRIVATE,
    // La más cercana, al final: es de la que sale al agregarla.
    before: [D.awsSqs, D.awsLoadBalancer],
    after: [D.awsRds, D.awsElastiCache, D.awsDynamoDb, D.awsS3, D.awsSqs, D.artifact],
    why: 'Sus copias reciben del balanceador y piden a los datos. En la subred privada no quedan expuestas.',
    home: PRIVATE_SUBNET,
  },
  [D.awsLambda]: {
    where: IN_REGION,
    before: [D.awsApiGateway, D.awsSqs, D.awsSns, D.awsS3, D.awsDynamoDb],
    after: [D.awsDynamoDb, D.awsRds, D.awsS3, D.awsSqs, D.awsSns],
    why: 'Algo tiene que despertarla (una petición, un mensaje, un archivo); luego guarda o avisa.',
    home: REGION,
  },

  [D.awsS3]: { where: IN_REGION, before: [D.awsCloudFront, D.awsEc2, D.awsEcs, D.awsLambda], after: [D.awsLambda], why: 'Guarda lo que otros le dejan. Al llegar un archivo puede despertar a una función.', home: REGION },
  [D.awsRds]: { where: IN_PRIVATE, before: [D.awsEc2, D.awsEcs, D.awsLambda], after: [], why: 'Es el final del camino: responde a tu código y no llama a nadie.', home: PRIVATE_SUBNET },
  [D.awsDynamoDb]: { where: IN_REGION, before: [D.awsLambda, D.awsEcs], after: [D.awsLambda], why: 'Responde a tu código. Si un dato cambia, puede despertar a una función.', home: REGION },
  [D.awsElastiCache]: { where: IN_PRIVATE, before: [D.awsEc2, D.awsEcs], after: [], why: 'La aplicación la consulta antes que a la base de datos; ella no llama a nadie.', home: PRIVATE_SUBNET },

  [D.awsSqs]: { where: IN_REGION, before: [D.awsLambda, D.awsEc2, D.awsEcs, D.awsSns], after: [D.awsLambda, D.awsEcs], why: 'Va en medio de dos partes: una deja el trabajo y la otra lo toma cuando puede.', home: REGION },
  [D.awsSns]: { where: IN_REGION, before: [D.awsLambda, D.awsEc2, D.awsEcs, D.awsCloudWatch], after: [D.awsSqs, D.awsLambda], why: 'Alguien da el aviso y ella lo reparte a todos los que escuchan.', home: REGION },
  [D.awsCloudWatch]: { where: IN_REGION, before: [D.awsEc2, D.awsEcs, D.awsLambda], after: [D.awsSns], why: 'Recibe las medidas de los servicios y, si algo va mal, avisa.', home: REGION },
};

export const deploymentHowTo: HowTo = { paths: [awsPath, ownServersPath], places };

/** Lo que recibe al usuario desde fuera: nada de adentro le hace peticiones. */
const FRONT_DOORS: ReadonlySet<string> = new Set([D.awsRoute53, D.awsCloudFront]);

/** Por qué un flujo entre esas dos piezas va en un orden raro: al revés de lo normal o hacia la puerta de entrada. null si no lo es. */
export function oddFlow(source: string, target: string): 'reversed' | 'toFrontDoor' | null {
  const place = places[source];
  if (!place || place.after.includes(target)) return null;
  if (place.before.includes(target)) return 'reversed';
  return FRONT_DOORS.has(target) && !place.before.every((type) => type === D.device) ? 'toFrontDoor' : null;
}
