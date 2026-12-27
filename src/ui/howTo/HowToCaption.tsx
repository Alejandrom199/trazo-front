import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect } from 'react';
import { addPieceFrom, pieceSource } from '@/canvas/addPiece';
import { choosePath, pieceOf, showStep, useFrameStripStore } from '@/canvas/frameStrip';
import { useAddArtifactAtCenter } from '@/canvas/placeArtifact';
import type { Diagram } from '@/core/model';
import { piecesOf, stepOfNode, type DiagramModule, type HowToPath, type HowToStep } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { ArtifactFigure } from '@/ui/artifacts/ArtifactFigure';
import { EdgeFigure } from '@/ui/artifacts/EdgeFigure';
import { ArtifactPlaceCard } from './ArtifactPlaceCard';

interface HowToCaptionProps {
  diagram: Diagram;
  module: DiagramModule;
  path: HowToPath;
  /** null: el diagrama terminado, sin ningún paso encima. */
  index: number | null;
}

/** Sobre la tira: qué se dibuja en este paso, por qué, y con qué piezas. */
export function HowToCaption({ diagram, module, path, index }: HowToCaptionProps) {
  useFollowSelection(diagram, path);
  const step = index === null ? undefined : path.steps[index];
  return (
    <div className="max-h-[42dvh] space-y-2 max-sm:max-h-[26dvh] overflow-y-auto border-b border-line/70 px-3.5 py-2.5 text-xs leading-relaxed text-ink-600">
      <div className="flex items-center gap-2">
        <p aria-live="polite" className="min-w-0 flex-1 text-[13px] font-semibold text-ink-900">
          {step ? `${index! + 1}. ${step.title}` : 'El diagrama, sin nada más'}
          {step?.optional && <span className="ml-2 rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium text-ink-600">Si hace falta</span>}
        </p>
        {module.howTo!.paths.length > 1 && (
          <select aria-label="Qué estás dibujando" value={path.id} onChange={(event) => choosePath(diagram, module, event.target.value)} className="h-8 max-w-44 shrink-0 rounded-md border border-line bg-surface px-1.5 text-xs text-ink-900">
            {module.howTo!.paths.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      <p>{step ? step.why : diagram.nodes.length > 0 ? 'Así queda. Con «Siguiente» se arma desde el principio, pieza por pieza.' : 'Está vacío. Con «Siguiente» ves qué va primero y puedes agregarlo desde aquí.'}</p>
      {step && <StepPieces diagram={diagram} module={module} step={step} />}
    </div>
  );
}

/** Las piezas del paso; la elegida se explica debajo y se señala en el lienzo. */
function StepPieces({ diagram, module, step }: { diagram: Diagram; module: DiagramModule; step: HowToStep }) {
  const piece = pieceOf(step, diagram, useFrameStripStore((state) => state.piece));
  const definition = module.artifacts.find((artifact) => artifact.type === piece);
  const place = module.howTo!.places[piece];
  return (
    <>
      <ul className="flex gap-1.5 overflow-x-auto pb-0.5">
        {piecesOf(step, diagram).map((type) => (
          <li key={type} className="shrink-0">
            <PieceButton type={type} module={module} isDrawn={[...diagram.nodes, ...diagram.edges].some((element) => element.artifactType === type)} isChosen={type === piece} />
          </li>
        ))}
      </ul>
      {definition && (
        <div className="space-y-1.5">
          <DrawnPieces type={piece} name={definition.name} diagram={diagram} module={module} />
          {place ? <ArtifactPlaceCard place={place} module={module} /> : <p className="text-ink-900">{definition.whatFor}</p>}
        </div>
      )}
    </>
  );
}

const FIGURE = { width: 44, height: 28 };

function PieceButton({ type, module, isDrawn, isChosen }: { type: string; module: DiagramModule; isDrawn: boolean; isChosen: boolean }) {
  const kind = module.nodeKinds[type];
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={() => useFrameStripStore.setState({ piece: type })}
      className={`flex h-11 items-center gap-2 rounded-lg border px-2 text-xs font-medium transition-colors ${isChosen ? 'border-accent/50 bg-accent-soft text-accent' : 'border-line bg-surface text-ink-900 hover:border-accent/50'} ${isDrawn ? '' : 'border-dashed'}`}
    >
      {kind ? <ArtifactFigure kind={kind} artifactType={type} box={FIGURE} /> : <EdgeFigure kind={module.edgeKinds[type]} box={FIGURE} />}
      {module.artifacts.find((artifact) => artifact.type === type)?.name}
    </button>
  );
}

/** Cómo se llaman las que ya están en el diagrama o, si falta, el botón que la pone en su sitio. */
function DrawnPieces({ type, name, diagram, module }: { type: string; name: string; diagram: Diagram; module: DiagramModule }) {
  const addAtCenter = useAddArtifactAtCenter();
  const isFigure = module.nodeKinds[type] !== undefined;
  const drawn = diagram.nodes.filter((node) => node.artifactType === type);
  const add = () => {
    const source = pieceSource(module, diagram, type, useDiagramStore.getState().selection.nodeIds[0]);
    if (source && !module.nodeKinds[type]?.drawnByHand) addPieceFrom(module, type, source);
    else addAtCenter(type);
  };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {drawn.length > 0 && <p>En tu diagrama: {drawn.map((node) => `«${node.label.trim() || name}»`).join(', ')}</p>}
      {isFigure ? (
        <button type="button" onClick={add} className="flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink-900 transition-colors hover:border-accent/50 hover:text-accent">
          <FontAwesomeIcon icon={faPlus} className="text-[10px]" />
          {drawn.length > 0 ? 'Agregar otra' : `Agregar ${name}`}
        </button>
      ) : (
        !diagram.edges.some((edge) => edge.artifactType === type) && <p>Se dibuja arrastrando desde el borde de una figura hasta otra.</p>
      )}
    </div>
  );
}

/** Al elegir una figura en el lienzo, o al agregarla, se pasa a su paso: así nunca queda oculta. */
function useFollowSelection(diagram: Diagram, path: HowToPath) {
  const selectedId = useDiagramStore((state) => (state.selection.nodeIds.length === 1 ? state.selection.nodeIds[0] : undefined));
  useEffect(() => {
    const node = diagram.nodes.find((candidate) => candidate.id === selectedId);
    const step = node ? stepOfNode(path, node) : null;
    if (node && step !== null && useFrameStripStore.getState().step !== null) showStep(step, node.artifactType);
    // Solo al cambiar la selección: pasar de paso con algo elegido no debe devolver al anterior.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);
}
