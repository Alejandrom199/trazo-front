import { describe, expect, it } from 'vitest';
import { pieceSource, withPiece } from '@/canvas/addPiece';
import { stepPresentation } from '@/canvas/canvasView';
import { atFrame, createEmptyDiagram, validateDiagram, type Diagram } from '@/core/model';
import { howToScenes, isStepDone, pathFor, pendingAt } from '@/core/registry';
import { deploymentModule } from '.';
import { AWS_SERVICE_TYPES, AWS_ZONE_TYPES, DeploymentArtifact as D } from './artifactTypes';
import { deploymentHowTo as howTo, oddFlow } from './howTo';
import { deploymentRules } from './rules';
import { awsMigrationTemplate, awsServerlessTemplate } from './templates/awsTemplates';
import { createDeploymentTemplateBuilder } from './templates/templateBuilder';

const blank = createEmptyDiagram({ diagramType: 'deployment', name: 'Tienda' });
const [aws, servers] = howTo.paths as [typeof howTo.paths[number], typeof howTo.paths[number]];
const types = (diagram: Diagram) => diagram.nodes.map((node) => node.artifactType);
const issues = (diagram: Diagram) => validateDiagram(diagram, deploymentRules);

describe('los pasos de «Cómo se hace»', () => {
  it('cada figura y cada flecha entra en un paso de algún camino, y solo en uno de cada camino', () => {
    const drawable = [...Object.keys(deploymentModule.nodeKinds), ...Object.keys(deploymentModule.edgeKinds)].filter((type) => type !== D.note && type !== D.annotationLink);
    const all = new Set(howTo.paths.flatMap((path) => path.steps.flatMap((step) => step.artifactTypes)));
    expect(drawable.filter((type) => !all.has(type))).toEqual([]);
    for (const path of howTo.paths) {
      const inPath = path.steps.flatMap((step) => step.artifactTypes);
      expect(new Set(inPath).size, path.name).toBe(inPath.length);
    }
  });

  it('el camino sale de lo dibujado; vacío empieza en AWS y se puede elegir el otro', () => {
    const { diagram } = awsMigrationTemplate;
    expect(pathFor(howTo, blank).id).toBe('aws');
    expect(pathFor(howTo, blank, 'servers').id).toBe('servers');
    expect(pathFor(howTo, diagram).id).toBe('servers');
    expect(pathFor(howTo, atFrame(diagram, diagram.frames[1]!.id)).id).toBe('aws');
  });

  it('en cada paso solo falta lo que viene después, y en el último está todo', () => {
    const { diagram } = awsServerlessTemplate;
    const seen = aws.steps.map((_, index) => diagram.nodes.length - pendingAt(aws, diagram, index).nodeIds.size);
    expect(seen).toEqual([1, 2, 5, 7, 9, 10, 10, 10]);
    expect(pendingAt(aws, diagram, 6).edgeIds.size).toBe(diagram.edges.length);
    expect(pendingAt(aws, diagram, 7)).toEqual({ nodeIds: new Set(), edgeIds: new Set() });
  });

  it('se señalan las piezas de las que se habla y no se toca el diagrama', () => {
    const { diagram } = awsServerlessTemplate;
    const before = JSON.stringify(diagram);
    const { currentIds } = stepPresentation(diagram, aws, 3, D.awsLambda);
    expect(diagram.nodes.filter((node) => currentIds.has(node.id)).map((node) => node.label)).toEqual(['Registrar pedido', 'Facturar']);
    expect(JSON.stringify(diagram)).toBe(before);
  });

  it('guardados como cuadros, el primero es el diagrama entero y se saltan los pasos sin nada', () => {
    const { diagram } = awsServerlessTemplate;
    const scenes = howToScenes(aws, diagram);
    expect(scenes.map((scene) => scene.name)).toEqual(['Diagrama', ...aws.steps.filter((step) => isStepDone(step, diagram)).map((step) => step.title)]);
    for (const { name, content } of scenes) {
      const ids = new Set(content.nodes.map((node) => node.id));
      expect(content.nodes.every((node) => !node.parentId || ids.has(node.parentId)), name).toBe(true);
      expect(content.edges.every((edge) => ids.has(edge.sourceId) && ids.has(edge.targetId)), name).toBe(true);
    }
    expect(scenes[0]!.content.nodes).toBe(diagram.nodes);
  });
});

describe('el lugar de cada pieza', () => {
  it('todas las de AWS lo tienen, y lo que va antes y después existe', () => {
    for (const type of [...AWS_SERVICE_TYPES, ...AWS_ZONE_TYPES]) expect(howTo.places[type], type).toBeDefined();
    for (const [type, { before, after, home }] of Object.entries(howTo.places)) {
      for (const other of [...before, ...after, ...(home ? [home.type] : [])]) expect(deploymentModule.nodeKinds[other], `${type}: ${other}`).toBeDefined();
    }
  });

  it('entre servicios, si uno va después de otro, el otro va antes de él', () => {
    for (const [type, { after }] of Object.entries(howTo.places)) {
      for (const next of after) {
        if (AWS_SERVICE_TYPES.has(type) && AWS_SERVICE_TYPES.has(next)) expect(howTo.places[next]!.before, `${type}, ${next}`).toContain(type);
      }
    }
  });

  it('agregando pieza por pieza desde un lienzo en blanco sale una arquitectura sin avisos de lugar', () => {
    const add = (diagram: Diagram, type: string) => withPiece(deploymentModule, diagram, type, pieceSource(deploymentModule, diagram, type)!).diagram;
    const start = createDeploymentTemplateBuilder();
    start.device('Navegador', { x: 0, y: 200 }, { width: 240, height: 170 });
    const { diagram: first } = start.build({ id: 't', name: 't', description: '', difficulty: 'básico', learningGoals: [] });
    const diagram = [D.awsRegion, D.awsVpc, D.awsSubnet, D.awsSubnet, D.awsLoadBalancer, D.awsEcs, D.awsRds, D.awsS3, D.artifact].reduce(add, first);

    const byId = new Map(diagram.nodes.map((node) => [node.id, node]));
    const parentName = (type: string) => byId.get(diagram.nodes.find((node) => node.artifactType === type)!.parentId ?? '')?.label;
    expect([D.awsLoadBalancer, D.awsEcs, D.awsRds, D.awsS3].map(parentName)).toEqual(['Subred pública', 'Subred privada', 'Subred privada', 'Región us-east-1']);
    const flows = diagram.edges.map((edge) => [byId.get(edge.sourceId)!.artifactType, byId.get(edge.targetId)!.artifactType]);
    expect(flows).toEqual([[D.device, D.awsLoadBalancer], [D.awsLoadBalancer, D.awsEcs], [D.awsEcs, D.awsRds], [D.awsEcs, D.awsS3], [D.artifact, D.awsEcs]]);
    expect(issues(diagram)).toEqual([]);

    // Nada queda encimado ni fuera de lo que lo contiene.
    for (const node of diagram.nodes) {
      const parent = byId.get(node.parentId ?? '');
      if (parent) expect(node.position.x + node.size.width <= parent.size.width && node.position.y + node.size.height <= parent.size.height, node.label).toBe(true);
      for (const other of diagram.nodes) {
        if (other === node || other.parentId !== node.parentId) continue;
        const apart = node.position.x + node.size.width <= other.position.x || other.position.x + other.size.width <= node.position.x || node.position.y + node.size.height <= other.position.y || other.position.y + other.size.height <= node.position.y;
        expect(apart, `${node.label} y ${other.label}`).toBe(true);
      }
    }
  });

  it('con servidores propios, lo que se instala queda dentro de la máquina y sin flecha', () => {
    const b = createDeploymentTemplateBuilder();
    const web = b.node('Servidor web', { x: 0, y: 0 }, { width: 300, height: 200 });
    const { diagram } = b.build({ id: 't', name: 't', description: '', difficulty: 'básico', learningGoals: [] });
    const source = diagram.nodes.find((node) => node.id === web)!;
    const added = withPiece(deploymentModule, diagram, D.artifact, source);
    expect(added.diagram.nodes.at(-1)!.parentId).toBe(web);
    expect(added.diagram.edges).toEqual([]);
    expect(servers.steps.filter((step) => isStepDone(step, added.diagram)).map((step) => step.title)).toEqual(['Las máquinas', 'Lo que instalas']);
    expect(types(added.diagram)).toEqual([D.node, D.artifact]);
  });
});

describe('flujos en un orden raro', () => {
  it('al revés y hacia la puerta de entrada se señalan; los habituales, no', () => {
    expect(oddFlow(D.awsRds, D.awsEcs)).toBe('reversed');
    expect(oddFlow(D.awsRds, D.awsRoute53)).toBe('toFrontDoor');
    expect([oddFlow(D.awsEcs, D.awsRds), oddFlow(D.awsSqs, D.awsLambda), oddFlow(D.awsRds, D.awsCloudWatch), oddFlow(D.awsRoute53, D.awsCloudFront), oddFlow(D.device, D.awsCloudFront)]).toEqual([null, null, null, null, null]);
  });

  it('se arregla con un clic, y ningún ejemplo lo tiene', () => {
    const b = createDeploymentTemplateBuilder();
    const region = b.region('Región', { x: 0, y: 0 }, { width: 900, height: 900 });
    const [api, register] = [b.service(D.awsApiGateway, 'API', { x: 40, y: 60 }, region), b.service(D.awsLambda, 'Registrar', { x: 400, y: 60 }, region)];
    b.connect(register, api, 'HTTPS');
    const { diagram } = b.build({ id: 't', name: 't', description: '', difficulty: 'básico', learningGoals: [] });
    const [issue] = issues(diagram);
    expect(issue).toMatchObject({ ruleId: 'deployment.odd-flow', severity: 'info', message: 'Lo habitual es que «API» pida a «Registrar», y la flecha va al revés.' });
    const fixed = issue!.fix!.apply(diagram, () => 'x');
    expect(fixed.edges[0]).toMatchObject({ sourceId: api, targetId: register });
    expect(issues(fixed)).toEqual([]);
    for (const template of deploymentModule.templates) expect(issues(template.diagram).filter(({ ruleId }) => ruleId === 'deployment.odd-flow'), template.name).toEqual([]);
  });
});
