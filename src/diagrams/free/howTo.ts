import type { ArtifactDefinition } from '@/core/model';
import type { DiagramModule, HowTo } from '@/core/registry';
import { FreeArtifact as F } from './artifactTypes';

/** Lo que explica o da nombre, y no es una pieza del dibujo. */
const TEXT_CATEGORIES: ReadonlySet<ArtifactDefinition['category']> = new Set(['texto', 'ecuación', 'anotación']);

/**
 * Cómo se arma un dibujo libre. Aquí ninguna pieza va siempre antes de otra: solo hay un orden para
 * empezar. Sirve también para las piezas de los demás diagramas, según lo que cada una es.
 */
export function freeHowTo({ artifacts, nodeKinds, edgeKinds }: Pick<DiagramModule, 'artifacts' | 'nodeKinds' | 'edgeKinds'>): HowTo {
  const isText = new Set(artifacts.filter(({ category }) => TEXT_CATEGORIES.has(category)).map(({ type }) => type));
  const figures = Object.keys(nodeKinds);
  const areas = figures.filter((type) => nodeKinds[type]!.isContainer);
  const texts = figures.filter((type) => !nodeKinds[type]!.isContainer && isText.has(type));
  const shapes = figures.filter((type) => !nodeKinds[type]!.isContainer && !isText.has(type));
  const ofCatalog = (types: readonly string[]) => types.filter((type) => type in nodeKinds || type in edgeKinds);

  return {
    places: {},
    paths: [
      {
        id: 'free',
        name: 'Un dibujo libre',
        steps: [
          {
            title: 'Las zonas',
            why: 'Si el dibujo tiene partes (el servidor, el equipo, la nube), empieza por las áreas que las separan: lo demás va dentro.',
            artifactTypes: areas,
            suggested: ofCatalog(['package.package', 'activity.partition', 'usecase.systemBoundary', 'deployment.node', 'deployment.awsRegion']),
            optional: true,
          },
          {
            title: 'Las figuras',
            why: 'Una por cada idea, sin preocuparte todavía por el orden. Usa la misma forma para cosas del mismo tipo: así se entiende sin leyenda.',
            artifactTypes: shapes,
            suggested: [F.roundedRectangle, F.rectangle, F.circle, F.diamond, F.cylinder, F.cloud, F.person],
          },
          {
            title: 'Las flechas',
            why: 'Une lo que tiene que ver y escribe por qué. Usa la línea discontinua para lo que es opcional o menos importante.',
            artifactTypes: Object.keys(edgeKinds),
            suggested: [F.arrow, F.plainLine, F.dashedArrow, F.dashedLine],
          },
          {
            title: 'Lo que lo explica',
            why: 'Al final: el título, las notas y las ecuaciones. Si una figura necesita mucha explicación, quizá son dos.',
            artifactTypes: texts,
            suggested: [F.heading, F.text, F.stickyNote, F.callout, F.equation, F.highlight],
            optional: true,
          },
        ],
      },
    ],
  };
}
