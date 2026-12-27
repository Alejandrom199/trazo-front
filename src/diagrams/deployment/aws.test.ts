import { describe, expect, it } from 'vitest';
import { atFrame, validateDiagram, type Diagram } from '@/core/model';
import { deploymentModule } from '.';
import { AWS_DEPLOY_TARGETS, AWS_SERVICE_TYPES, AWS_ZONE_TYPES, DeploymentArtifact as D } from './artifactTypes';
import { awsArtifacts, AWS_SERVICES } from './aws';
import { resolveDeploymentConnection } from './connections';
import { narrateDeployment } from './narrator';
import { deploymentRules } from './rules';
import { awsMigrationTemplate, awsServerlessTemplate } from './templates/awsTemplates';
import { createDeploymentTemplateBuilder } from './templates/templateBuilder';

const info = { id: 't', name: 't', description: '', difficulty: 'básico' as const, learningGoals: [] };
const at = { x: 0, y: 0 };
const box = { width: 300, height: 200 };
const ruleIds = (diagram: Diagram) => validateDiagram(diagram, deploymentRules).map((issue) => issue.ruleId);

describe('piezas de AWS', () => {
  it('cada una tiene figura, explicación y, si es un servicio, icono', () => {
    const types = [...AWS_ZONE_TYPES, ...AWS_SERVICE_TYPES];
    expect(awsArtifacts.map((artifact) => artifact.type).sort()).toEqual([...types].sort());
    for (const type of types) expect(deploymentModule.nodeKinds[type], type).toBeDefined();
    expect(Object.keys(AWS_SERVICES).sort()).toEqual([...AWS_SERVICE_TYPES].sort());
  });

  const b = createDeploymentTemplateBuilder();
  const [phone, server] = [b.device('Teléfono', at, box), b.node('Servidor', at, box)];
  const [api, files, users] = [b.service(D.awsApiGateway, 'API', at), b.service(D.awsS3, 'Archivos', at), b.service(D.awsCognito, 'Usuarios', at)];
  const [region, jar] = [b.region('Región', at, box), b.artifact('api.jar', at)];
  const { diagram } = b.build(info);
  const kindOf = (from: string, to: string) => {
    const result = resolveDeploymentConnection(diagram, from, to);
    return result.allowed ? result.edgeType : null;
  };

  it('entre servicios, o con una máquina, va un flujo; entre máquinas sigue siendo un camino', () => {
    expect([kindOf(api, files), kindOf(phone, api), kindOf(server, region)]).toEqual([D.cloudFlow, D.cloudFlow, D.cloudFlow]);
    expect(kindOf(phone, server)).toBe(D.communicationPath);
  });

  it('un artefacto solo se despliega donde se ejecuta o se guarda', () => {
    expect([kindOf(jar, files), kindOf(jar, server)]).toEqual([D.deployment, D.deployment]);
    expect([kindOf(jar, users), kindOf(jar, region), kindOf(files, jar)]).toEqual([null, null, null]);
    expect(AWS_DEPLOY_TARGETS.has(D.awsSqs)).toBe(false);
  });
});

describe('reglas de AWS', () => {
  const network = (access: 'public' | 'private') => {
    const b = createDeploymentTemplateBuilder();
    const region = b.region('Región', at, { width: 900, height: 900 });
    const subnet = b.subnet('Subred', access, at, box, b.vpc('VPC', at, { width: 700, height: 700 }, region));
    b.service(D.awsRds, 'Pedidos', at, subnet);
    return b.build(info).diagram;
  };

  it('la base de datos no va en una subred pública', () => {
    expect(ruleIds(network('public'))).toEqual(['deployment.public-database']);
    expect(ruleIds(network('private'))).toEqual([]);
  });

  it('una subred suelta se señala', () => {
    const { nodes, ...rest } = network('private');
    expect(ruleIds({ ...rest, nodes: nodes.map((node) => (node.artifactType === D.awsSubnet ? { ...node, parentId: null } : node)) })).toEqual(['deployment.subnet-loose']);
  });
});

describe('ejemplos de AWS', () => {
  it('sin servidores: se narra servicio por servicio y qué le pide cada uno a otro', () => {
    const lines = narrateDeployment(awsServerlessTemplate.diagram).map((line) => line.text);
    expect(ruleIds(awsServerlessTemplate.diagram)).toEqual([]);
    expect(lines).toContain('«Registrar pedido» llama a «Pedidos por facturar» (encola).');
    expect(lines.some((line) => line.startsWith('En «Región us-east-1» están «Fotos de productos»'))).toBe(true);
  });

  it('migración: el programa y los datos son los mismos en los dos cuadros; los servidores se retiran', () => {
    const { diagram } = awsMigrationTemplate;
    const toBe = atFrame(diagram, diagram.frames[1]!.id);
    const labels = ({ nodes }: Diagram) => new Map(nodes.map((node) => [node.id, node.label]));
    const kept = [...labels(diagram)].filter(([id]) => labels(toBe).has(id)).map(([, label]) => label);
    expect(kept).toEqual(['Navegador del cliente', 'tienda.war', 'tienda.sql']);
    expect(narrateDeployment(toBe).map((line) => line.text)).toContain('En «Tienda (2 copias)» se despliega «tienda.war».');
  });
});
