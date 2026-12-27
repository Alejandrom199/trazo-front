import {
  faBell, faBolt, faChartLine, faCubes, faDatabase, faDoorOpen, faGlobe, faIdBadge, faLayerGroup, faMicrochip, faRoute, faScaleBalanced, faServer, faTableCells, faBoxArchive,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import type { ArtifactDefinition, ConnectionRules } from '@/core/model';
import { DeploymentArtifact as D } from './artifactTypes';

/**
 * Piezas de Amazon Web Services para el diagrama de despliegue: los límites de la red
 * (región, VPC, subred) y los servicios más usados. No son de UML; cada una dice a qué
 * equivale. Los iconos son genéricos: los oficiales son marca de Amazon.
 */

/** Color de la familia del servicio, como en los diagramas de AWS. */
const COMPUTE = 'var(--color-mark-orange)';
const DATA = 'var(--color-mark-blue)';
const STORAGE = 'var(--color-mark-green)';
const NETWORK = 'var(--color-mark-purple)';
const INTEGRATION = 'var(--color-mark-pink)';
const SECURITY = 'var(--color-mark-red)';

export interface AwsLook {
  /** Nombre del servicio en AWS; también con el que nace la figura. */
  service: string;
  icon: IconDefinition;
  color: string;
}

export const AWS_SERVICES: Readonly<Record<string, AwsLook>> = {
  [D.awsRoute53]: { service: 'Route 53', icon: faRoute, color: NETWORK },
  [D.awsCloudFront]: { service: 'CloudFront', icon: faGlobe, color: NETWORK },
  [D.awsLoadBalancer]: { service: 'Load Balancer', icon: faScaleBalanced, color: NETWORK },
  [D.awsApiGateway]: { service: 'API Gateway', icon: faDoorOpen, color: NETWORK },
  [D.awsEc2]: { service: 'EC2', icon: faMicrochip, color: COMPUTE },
  [D.awsEcs]: { service: 'ECS', icon: faCubes, color: COMPUTE },
  [D.awsLambda]: { service: 'Lambda', icon: faBolt, color: COMPUTE },
  [D.awsS3]: { service: 'S3', icon: faBoxArchive, color: STORAGE },
  [D.awsRds]: { service: 'RDS', icon: faDatabase, color: DATA },
  [D.awsDynamoDb]: { service: 'DynamoDB', icon: faTableCells, color: DATA },
  [D.awsElastiCache]: { service: 'ElastiCache', icon: faServer, color: DATA },
  [D.awsSqs]: { service: 'SQS', icon: faLayerGroup, color: INTEGRATION },
  [D.awsSns]: { service: 'SNS', icon: faBell, color: INTEGRATION },
  [D.awsCognito]: { service: 'Cognito', icon: faIdBadge, color: SECURITY },
  [D.awsCloudWatch]: { service: 'CloudWatch', icon: faChartLine, color: INTEGRATION },
};

const MANY: ConnectionRules = { minIn: 0, maxIn: null, minOut: 0, maxOut: null };

type AwsText = Pick<ArtifactDefinition, 'name' | 'whatIs' | 'whatFor' | 'whyExists' | 'whenToUse' | 'whenNotToUse' | 'commonMistakes' | 'example' | 'relatedArtifacts'> & { rules?: string[] };

const aws = (type: string, subgroup: string, notation: string, rules: string[], text: AwsText): ArtifactDefinition => ({
  type,
  diagramType: 'deployment',
  category: 'servicio en la nube',
  subgroup,
  umlName: '',
  notation,
  connectionRules: MANY,
  ...text,
  rules: [...(text.rules ?? []), ...rules],
});

const NETWORK_GROUP = 'Red y límites';
const COMPUTE_GROUP = 'Cómputo';
const DATA_GROUP = 'Datos y archivos';
const SUPPORT_GROUP = 'Integración y apoyo';

const service = (type: string, subgroup: string, text: AwsText) =>
  aws(type, subgroup, 'Una tarjeta con el icono del servicio, su nombre y, si le pones otro nombre, a qué servicio corresponde.', ['Se une a otros servicios con un flujo, que va de quien pide a quien responde.'], text);

const zone = (type: string, notation: string, text: AwsText) => aws(type, NETWORK_GROUP, notation, ['Contiene otras piezas: arrástralas dentro.'], text);

export const awsArtifacts: ArtifactDefinition[] = [
  zone(D.awsRegion, 'Un recuadro de borde discontinuo con su nombre arriba a la izquierda.', {
    name: 'Región de AWS',
    whatIs: 'El lugar del mundo donde están los servidores: «us-east-1» (Virginia), «sa-east-1» (São Paulo).',
    whatFor: 'Dice en qué país viven los datos y qué queda junto a qué.',
    whyExists: 'La distancia hace más lenta cada respuesta, y algunas leyes obligan a guardar los datos en cierto país.',
    whenToUse: ['Siempre que dibujes algo en AWS: es el límite de afuera.', 'Dos regiones, si hay un plan para cuando una falle.'],
    whenNotToUse: ['Para CloudFront y Route 53: son globales y van fuera.'],
    commonMistakes: ['Elegir la región sin pensar en dónde están los usuarios.'],
    example: '«us-east-1» con la VPC de la tienda y su almacén S3.',
    relatedArtifacts: [D.awsVpc, D.awsSubnet],
  }),
  zone(D.awsVpc, 'Un recuadro de borde continuo con su nombre arriba a la izquierda.', {
    name: 'VPC',
    whatIs: 'Una red privada y aislada dentro de una región.',
    whatFor: 'Separa tus servidores de los de los demás y decide qué se puede alcanzar desde internet.',
    whyExists: 'Una base de datos no debería estar expuesta: la red es la primera barrera.',
    whenToUse: ['Para servidores, contenedores, balanceadores y bases de datos RDS.'],
    whenNotToUse: ['Para S3, DynamoDB, SQS o Lambda sin red propia: no viven en tu VPC.'],
    commonMistakes: ['Meter dentro servicios que no viven en una VPC.'],
    example: '«VPC de producción» con una subred pública y una privada.',
    relatedArtifacts: [D.awsRegion, D.awsSubnet],
  }),
  zone(D.awsSubnet, 'Un recuadro de fondo verde si es pública, o azul si es privada.', {
    name: 'Subred',
    whatIs: 'Una parte de la VPC. La pública se alcanza desde internet; la privada, solo desde dentro.',
    whatFor: 'Muestra qué queda a la vista de internet y qué no.',
    whyExists: 'Lo normal es que solo el balanceador esté expuesto, y la aplicación y los datos detrás.',
    whenToUse: ['Una pública para el balanceador y una privada para la aplicación y la base de datos.'],
    whenNotToUse: ['Si el sistema no tiene VPC (todo con Lambda, S3 y DynamoDB).'],
    rules: ['Va dentro de una VPC.', 'En Propiedades se elige si es pública o privada.'],
    commonMistakes: ['Dejar la base de datos en una subred pública.'],
    example: '«Subred privada» con la aplicación en ECS y su base de datos en RDS.',
    relatedArtifacts: [D.awsVpc, D.awsLoadBalancer, D.awsRds],
  }),
  service(D.awsRoute53, NETWORK_GROUP, {
    name: 'Route 53',
    whatIs: 'El servicio de nombres (DNS): convierte «mitienda.com» en la dirección a la que hay que ir.',
    whatFor: 'Es la primera parada de cualquier petición; también puede enviar a otra región si una falla.',
    whyExists: 'Las direcciones de los servidores cambian; el nombre no.',
    whenToUse: ['Cuando el nombre de dominio o el cambio de región importan en el diagrama.'],
    whenNotToUse: ['Si solo alarga el dibujo sin decir nada nuevo.'],
    commonMistakes: ['Dibujar que los datos pasan por él: solo dice a dónde ir.'],
    example: 'El navegador pregunta a Route 53 y después va a CloudFront.',
    relatedArtifacts: [D.awsCloudFront, D.awsLoadBalancer],
  }),
  service(D.awsCloudFront, NETWORK_GROUP, {
    name: 'CloudFront',
    whatIs: 'Una red de entrega (CDN): guarda copias de tus páginas e imágenes cerca de cada usuario.',
    whatFor: 'Acelera el sitio y quita trabajo a los servidores.',
    whyExists: 'Pedir la misma imagen a otro continente en cada visita es lento y caro.',
    whenToUse: ['Para servir un sitio o archivos guardados en S3.', 'Delante de un balanceador o una API.'],
    whenNotToUse: ['Para un sistema interno que se usa en una sola oficina.'],
    commonMistakes: ['Dibujarlo dentro de una región: es global.'],
    example: 'CloudFront entrega las imágenes que están en S3.',
    relatedArtifacts: [D.awsS3, D.awsRoute53],
  }),
  service(D.awsLoadBalancer, NETWORK_GROUP, {
    name: 'Balanceador (ELB)',
    whatIs: 'Reparte las peticiones entre varias copias de la aplicación.',
    whatFor: 'Si una copia falla o hay mucha gente, las demás siguen respondiendo.',
    whyExists: 'Un solo servidor es un punto único de falla.',
    whenToUse: ['Delante de EC2 o ECS, cuando hay más de una copia.'],
    whenNotToUse: ['Delante de Lambda, donde lo habitual es API Gateway.'],
    commonMistakes: ['Ponerlo en una subred privada cuando debe recibir a los usuarios.'],
    example: 'El balanceador está en la subred pública; la aplicación, en la privada.',
    relatedArtifacts: [D.awsEcs, D.awsEc2, D.awsSubnet],
  }),
  service(D.awsApiGateway, NETWORK_GROUP, {
    name: 'API Gateway',
    whatIs: 'La puerta de entrada de una API: recibe cada petición, revisa el permiso y la pasa a quien la atiende.',
    whatFor: 'Evita repetir en cada función el control de acceso, los límites de uso y las versiones.',
    whyExists: 'Las funciones Lambda no tienen una dirección pública cómoda por sí solas.',
    whenToUse: ['Delante de funciones Lambda.', 'Cuando la API se ofrece a terceros.'],
    whenNotToUse: ['Si ya hay un balanceador que cumple ese papel.'],
    commonMistakes: ['Dejarla sin control de acceso.'],
    example: 'API Gateway recibe «crear pedido» y llama a la función que lo registra.',
    relatedArtifacts: [D.awsLambda, D.awsCognito],
  }),
  service(D.awsEc2, COMPUTE_GROUP, {
    name: 'EC2',
    whatIs: 'Un servidor virtual: eliges su tamaño y su sistema operativo, y lo administras tú.',
    whatFor: 'Correr casi cualquier programa sin cambiarlo.',
    whyExists: 'Es lo más parecido a un servidor propio: el primer paso de muchas migraciones.',
    whenToUse: ['Para mover una aplicación tal como está.', 'Cuando se necesita control del sistema operativo.'],
    whenNotToUse: ['Si nadie va a instalar parches ni vigilarlo: usa ECS o Lambda.'],
    commonMistakes: ['Dejar una sola instancia y llamarlo alta disponibilidad.'],
    example: '«Servidor de la tienda» en EC2, con tienda.war desplegado.',
    relatedArtifacts: [D.awsEcs, D.awsLoadBalancer, D.artifact],
  }),
  service(D.awsEcs, COMPUTE_GROUP, {
    name: 'ECS (contenedores)',
    whatIs: 'Corre contenedores Docker y cuida que siempre haya las copias que pediste. Con Fargate no hay servidores que administrar.',
    whatFor: 'Desplegar versiones nuevas sin cortes y crecer según la demanda.',
    whyExists: 'Mantener contenedores a mano en varios servidores es frágil.',
    whenToUse: ['Para aplicaciones que ya están en un contenedor.'],
    whenNotToUse: ['Para tareas cortas y esporádicas: Lambda sale más simple.'],
    commonMistakes: ['Guardar archivos dentro del contenedor: se pierden al reemplazarlo.'],
    example: '«Aplicación» en ECS con dos copias, detrás del balanceador.',
    relatedArtifacts: [D.awsEc2, D.awsLoadBalancer, D.awsLambda],
  }),
  service(D.awsLambda, COMPUTE_GROUP, {
    name: 'Lambda',
    whatIs: 'Una función que se ejecuta solo cuando ocurre algo: una petición, un archivo nuevo, un mensaje.',
    whatFor: 'Pagar solo por lo que se usa y olvidarse de los servidores.',
    whyExists: 'Muchos trabajos duran un segundo: no justifican un servidor encendido todo el día.',
    whenToUse: ['Para APIs pequeñas, procesos por evento y tareas programadas.'],
    whenNotToUse: ['Para procesos de más de 15 minutos: Lambda los corta.'],
    commonMistakes: ['Guardar datos en la función: no recuerda nada entre una ejecución y otra.'],
    example: 'Al subir una foto a S3, una Lambda crea la miniatura.',
    relatedArtifacts: [D.awsApiGateway, D.awsSqs, D.awsDynamoDb],
  }),
  service(D.awsS3, DATA_GROUP, {
    name: 'S3',
    whatIs: 'Un almacén de archivos prácticamente sin límite.',
    whatFor: 'Guardar imágenes, documentos, copias de seguridad o un sitio web completo.',
    whyExists: 'El disco de un servidor se llena, se daña y no se comparte.',
    whenToUse: ['Para archivos que suben los usuarios.', 'Para un sitio de páginas estáticas.'],
    whenNotToUse: ['Como base de datos: no se consulta por campos.'],
    commonMistakes: ['Dejar el almacén abierto a todo internet.'],
    example: 'Las fotos de los productos están en S3 y las entrega CloudFront.',
    relatedArtifacts: [D.awsCloudFront, D.awsLambda],
  }),
  service(D.awsRds, DATA_GROUP, {
    name: 'RDS',
    whatIs: 'Una base de datos relacional (MySQL, PostgreSQL, SQL Server…) que AWS instala, respalda y actualiza.',
    whatFor: 'Conservar el mismo SQL sin administrar el servidor.',
    whyExists: 'Los respaldos y los parches de una base de datos propia se olvidan hasta que hacen falta.',
    whenToUse: ['Para datos con relaciones y transacciones: pedidos, facturas, clientes.'],
    whenNotToUse: ['Para millones de lecturas simples por segundo: DynamoDB escala mejor.'],
    rules: ['Va en una subred privada.'],
    commonMistakes: ['Dejarla en una subred pública.', 'No tener réplica en otra zona.'],
    example: '«Pedidos» en RDS con PostgreSQL, en la subred privada.',
    relatedArtifacts: [D.awsSubnet, D.awsDynamoDb, D.awsElastiCache],
  }),
  service(D.awsDynamoDb, DATA_GROUP, {
    name: 'DynamoDB',
    whatIs: 'Una base de datos de clave y valor, sin servidores ni esquema fijo.',
    whatFor: 'Responder en milisegundos con cualquier cantidad de usuarios.',
    whyExists: 'Las bases relacionales cuestan de repartir entre muchas máquinas.',
    whenToUse: ['Cuando se sabe de antemano por qué clave se va a buscar: carritos, sesiones, perfiles.'],
    whenNotToUse: ['Para informes con cruces de tablas.'],
    commonMistakes: ['Diseñarla como si fuera relacional.'],
    example: '«Carritos» en DynamoDB, buscados por el código del cliente.',
    relatedArtifacts: [D.awsLambda, D.awsRds],
  }),
  service(D.awsElastiCache, DATA_GROUP, {
    name: 'ElastiCache',
    whatIs: 'Una memoria rápida (Redis) donde se guarda por un rato lo que se pide a menudo.',
    whatFor: 'Aliviar la base de datos y responder antes.',
    whyExists: 'Repetir la misma consulta mil veces por minuto es trabajo perdido.',
    whenToUse: ['Para catálogos, sesiones y resultados caros de calcular.'],
    whenNotToUse: ['Como único lugar de un dato importante: puede borrarse.'],
    commonMistakes: ['No decidir cuándo caduca lo guardado.'],
    example: 'La aplicación mira primero ElastiCache y, si no está, va a RDS.',
    relatedArtifacts: [D.awsRds, D.awsEcs],
  }),
  service(D.awsSqs, SUPPORT_GROUP, {
    name: 'SQS (cola)',
    whatIs: 'Una cola de mensajes: quien produce deja el trabajo y quien consume lo toma cuando puede.',
    whatFor: 'Que un pico de trabajo o una caída no pierda pedidos.',
    whyExists: 'Si dos partes se llaman directamente, la caída de una detiene a la otra.',
    whenToUse: ['Para trabajos que pueden esperar: correos, facturas, conversión de imágenes.'],
    whenNotToUse: ['Si el usuario necesita la respuesta en ese momento.'],
    commonMistakes: ['Suponer que cada mensaje llega una sola vez: puede repetirse.'],
    example: '«Pedidos por facturar» entre la tienda y la función que factura.',
    relatedArtifacts: [D.awsLambda, D.awsSns],
  }),
  service(D.awsSns, SUPPORT_GROUP, {
    name: 'SNS (avisos)',
    whatIs: 'Envía un mismo aviso a varios destinos: correo, SMS, colas o funciones.',
    whatFor: 'Que quien avisa no tenga que saber quién escucha.',
    whyExists: 'Agregar un destino más no debería obligar a cambiar el programa que avisa.',
    whenToUse: ['Cuando un hecho interesa a varios: «pedido pagado».'],
    whenNotToUse: ['Para guardar trabajo pendiente: eso es una cola SQS.'],
    commonMistakes: ['Confundirlo con SQS: SNS reparte y no espera.'],
    example: '«Pedido enviado» avisa por correo al cliente y a la bodega.',
    relatedArtifacts: [D.awsSqs, D.awsLambda],
  }),
  service(D.awsCognito, SUPPORT_GROUP, {
    name: 'Cognito',
    whatIs: 'El registro y el inicio de sesión de los usuarios, ya hechos.',
    whatFor: 'No guardar contraseñas en tu propia base de datos.',
    whyExists: 'Hacer bien la seguridad del acceso es difícil y siempre igual.',
    whenToUse: ['Para aplicaciones web o móviles con usuarios propios.'],
    whenNotToUse: ['Para los permisos entre servicios de AWS: de eso se ocupa IAM.'],
    commonMistakes: ['Revisar el acceso solo en la pantalla y no en la API.'],
    example: 'API Gateway comprueba con Cognito que la sesión es válida.',
    relatedArtifacts: [D.awsApiGateway],
  }),
  service(D.awsCloudWatch, SUPPORT_GROUP, {
    name: 'CloudWatch',
    whatIs: 'Reúne los registros y las medidas de todos los servicios, y avisa si algo se sale de lo normal.',
    whatFor: 'Enterarse de una falla antes que los usuarios.',
    whyExists: 'Sin medidas, un sistema repartido en diez servicios no se puede diagnosticar.',
    whenToUse: ['Cuando el diagrama deba decir quién vigila y a quién se avisa.'],
    whenNotToUse: ['Unido a cada servicio: llena el dibujo de flechas. Basta una nota.'],
    commonMistakes: ['Guardar registros y no poner ninguna alarma.'],
    example: 'Una alarma de CloudWatch avisa por SNS si la base de datos se queda sin espacio.',
    relatedArtifacts: [D.awsSns],
  }),
];
