import { DeploymentArtifact as D } from '../artifactTypes';
import { createDeploymentTemplateBuilder } from './templateBuilder';

/** Intermedio: una API sin servidores que administrar; todo son servicios de AWS. */
export const awsServerlessTemplate = (() => {
  const b = createDeploymentTemplateBuilder();
  const phone = b.device('Aplicación del cliente', { x: 0, y: 175 }, { width: 240, height: 170 });
  const cdn = b.service(D.awsCloudFront, 'CloudFront', { x: 330, y: 65 });
  const region = b.region('Región us-east-1', { x: 560, y: 0 }, { width: 740, height: 560 });
  const files = b.service(D.awsS3, 'Fotos de productos', { x: 40, y: 65 }, region);
  const gateway = b.service(D.awsApiGateway, 'API de pedidos', { x: 40, y: 230 }, region);
  const users = b.service(D.awsCognito, 'Usuarios', { x: 40, y: 420 }, region);
  const register = b.service(D.awsLambda, 'Registrar pedido', { x: 300, y: 230 }, region);
  const orders = b.service(D.awsDynamoDb, 'Pedidos', { x: 560, y: 230 }, region);
  const queue = b.service(D.awsSqs, 'Pedidos por facturar', { x: 300, y: 420 }, region);
  const billing = b.service(D.awsLambda, 'Facturar', { x: 560, y: 420 }, region);
  b.connect(phone, cdn, 'fotos');
  b.connect(cdn, files, 'fotos nuevas');
  b.connect(phone, gateway, 'HTTPS');
  b.connect(gateway, users, 'valida la sesión');
  b.connect(gateway, register, 'crear pedido');
  b.connect(register, orders, 'guarda');
  b.connect(register, queue, 'encola');
  b.connect(queue, billing, 'entrega');
  return b.build({
    id: 'deployment.aws-serverless',
    name: 'API sin servidores en AWS',
    description: 'La aplicación pide las fotos a CloudFront y los pedidos a API Gateway. Una función los guarda en DynamoDB y deja la factura en una cola: si facturar falla, el pedido no se pierde.',
    difficulty: 'intermedio',
    learningGoals: [D.awsRegion, D.awsApiGateway, D.awsLambda, D.awsDynamoDb, D.awsSqs, D.cloudFlow],
  });
})();

/** Avanzado: la misma tienda hoy (AS IS), en dos servidores propios, y como quedará en AWS (TO BE). */
export const awsMigrationTemplate = (() => {
  const b = createDeploymentTemplateBuilder();
  const browser = b.device('Navegador del cliente', { x: 0, y: 300 }, { width: 240, height: 170 });
  const web = b.node('Servidor web', { x: 480, y: 0 }, { width: 300, height: 200 });
  const program = b.artifact('tienda.war', { x: 65, y: 90 }, web);
  const database = b.node('Servidor de base de datos', { x: 960, y: 0 }, { width: 300, height: 200 });
  const data = b.artifact('tienda.sql', { x: 65, y: 90 }, database);
  b.connect(browser, web, 'HTTPS');
  b.connect(web, database, 'TCP 5432 (PostgreSQL)');
  b.frame('AS IS', 'Hoy todo depende de dos servidores en la oficina: si uno se apaga, la tienda deja de vender.');

  const cdn = b.service(D.awsCloudFront, 'CloudFront', { x: 330, y: 335 });
  const region = b.region('Región us-east-1', { x: 540, y: 270 }, { width: 720, height: 580 });
  const images = b.service(D.awsS3, 'Imágenes', { x: 55, y: 65 }, region);
  const vpc = b.vpc('VPC de producción', { x: 25, y: 200 }, { width: 670, height: 355 }, region);
  const publicSubnet = b.subnet('Subred pública', 'public', { x: 20, y: 45 }, { width: 190, height: 290 }, vpc);
  const privateSubnet = b.subnet('Subred privada', 'private', { x: 235, y: 45 }, { width: 415, height: 290 }, vpc);
  const balancer = b.service(D.awsLoadBalancer, 'Balanceador', { x: 30, y: 55 }, publicSubnet);
  const store = b.service(D.awsEcs, 'Tienda (2 copias)', { x: 30, y: 55 }, privateSubnet);
  const orders = b.service(D.awsRds, 'Pedidos', { x: 255, y: 55 }, privateSubnet);
  // El programa y los datos son los mismos: solo cambian de sitio.
  b.moveInto(program, privateSubnet, { x: 20, y: 210 });
  b.moveInto(data, privateSubnet, { x: 245, y: 210 });
  b.retire(web, database);
  b.connect(browser, cdn, 'HTTPS');
  b.connect(cdn, images, 'imágenes');
  // Sale por abajo para no encimarse con la de las imágenes.
  b.connect(cdn, balancer, 'páginas', [{ x: 395, y: 620 }]);
  b.connect(balancer, store, 'HTTP');
  b.connect(store, orders, 'SQL');
  b.connect(program, store);
  b.connect(data, orders);
  b.frame('TO BE', 'La tienda se muda a AWS con el mismo programa y los mismos datos. Ahora hay dos copias detrás de un balanceador, y la base de datos no se alcanza desde internet.');

  return b.build({
    id: 'deployment.aws-migration',
    name: 'Migrar a AWS (AS IS / TO BE)',
    description: 'Dos cuadros del mismo sistema: hoy, en dos servidores propios, y como quedará en AWS. Reprodúcelo para ver qué se muda, qué es nuevo y qué se retira.',
    difficulty: 'avanzado',
    learningGoals: [D.awsVpc, D.awsSubnet, D.awsLoadBalancer, D.awsEcs, D.awsRds, D.deployment],
  });
})();
