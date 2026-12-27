import { faCheck, faChevronDown, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { ReactNode } from 'react';
import { addPieceFrom } from '@/canvas/addPiece';
import type { Diagram, DiagramNode } from '@/core/model';
import type { ArtifactPlace, DiagramModule } from '@/core/registry';

interface ArtifactPlaceCardProps {
  place: ArtifactPlace;
  module: DiagramModule;
  /** Con una figura concreta, lo que va después se puede agregar desde ella. */
  from?: { node: DiagramNode; diagram: Diagram };
}

/** El lugar de una pieza: dónde va, qué suele haber antes y después, y por qué. */
export function ArtifactPlaceCard({ place, module, from }: ArtifactPlaceCardProps) {
  const nameOf = (type: string) => module.artifacts.find((artifact) => artifact.type === type)?.name ?? type;
  const names = (types: readonly string[]) => types.map(nameOf).join(', ');
  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-ink-600">
      <p className="text-ink-900">{place.why}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        {place.where && <Row label="Dónde va">{place.where}</Row>}
        <Row label="Antes va">{names(place.before) || 'Nada: por aquí se empieza'}</Row>
        <Row label="Después va">
          {place.after.length === 0 ? 'Nada: aquí termina el camino' : from ? <NextPieces types={place.after} module={module} nameOf={nameOf} {...from} /> : names(place.after)}
        </Row>
      </dl>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-400">{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

interface NextPiecesProps {
  types: readonly string[];
  module: DiagramModule;
  nameOf: (type: string) => string;
  node: DiagramNode;
  diagram: Diagram;
}

/** Cada pieza que puede seguir: un clic la agrega en su sitio y ya unida; las que ya están llevan una marca. */
function NextPieces({ types, module, nameOf, node, diagram }: NextPiecesProps) {
  const neighbors = new Set(diagram.edges.flatMap((edge) => (edge.sourceId === node.id ? [edge.targetId] : edge.targetId === node.id ? [edge.sourceId] : [])));
  const isThere = (type: string) => diagram.nodes.some((other) => other.artifactType === type && (neighbors.has(other.id) || other.parentId === node.id));
  return (
    <span className="flex flex-wrap gap-1.5">
      {types.map((type) => {
        const there = isThere(type);
        return (
          <button
            key={type}
            type="button"
            disabled={node.locked}
            aria-label={`Agregar ${nameOf(type)} después de esta figura${there ? ' (ya hay)' : ''}`}
            title={there ? 'Ya hay: un clic agrega otra' : 'Agregarla en su sitio y ya unida'}
            onClick={() => addPieceFrom(module, type, node)}
            className={`flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors hover:border-accent/50 hover:text-accent disabled:opacity-40 ${there ? 'border-accent/40 bg-accent-soft text-accent' : 'border-line bg-surface text-ink-900'}`}
          >
            <FontAwesomeIcon icon={there ? faCheck : faPlus} className="text-[10px]" />
            {nameOf(type)}
          </button>
        );
      })}
    </span>
  );
}

/** En Propiedades, plegado: quien solo quiere dibujar no lo ve abierto. */
export function PlaceDisclosure({ node, diagram, module }: { node: DiagramNode; diagram: Diagram; module: DiagramModule }) {
  const place = module.howTo?.places[node.artifactType];
  if (!place) return null;
  return (
    <details className="group rounded-lg border border-line">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 px-3 text-xs font-medium text-ink-900">
        Qué va antes y después
        <FontAwesomeIcon icon={faChevronDown} className="ml-auto text-[10px] text-ink-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-3 py-2.5">
        <ArtifactPlaceCard place={place} module={module} from={{ node, diagram }} />
      </div>
    </details>
  );
}
