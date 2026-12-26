import { useReactFlow, ViewportPortal } from '@xyflow/react';
import { useRef, useState, type PointerEvent } from 'react';
import type { Position } from '@/core/model';
import type { DiagramModule } from '@/core/registry';
import { useDiagramStore } from '@/core/store/diagramStore';
import { createDrawing, insideItsContainer } from './drawingActions';
import { usePenStore } from './penStore';

/** Distancia mínima en pantalla entre puntos del trazo: evita guardar cientos de puntos casi iguales. */
const MIN_STEP = 3;

interface Stroke {
  pointerId: number;
  lastScreen: Position;
  /** En coordenadas del lienzo. */
  points: Position[];
}

/**
 * Capa de la pluma: encima del lienzo, recoge el trazo y, al soltar, lo agrega como una
 * figura más. No lo selecciona, para poder seguir dibujando.
 */
export function PenLayer({ module }: { module: DiagramModule }) {
  const { screenToFlowPosition } = useReactFlow();
  const tip = usePenStore((state) => state.tip);
  const style = usePenStore((state) => state.styles[state.tip]);
  // El trazo va en un ref (los eventos llegan más rápido que los renders); el estado solo redibuja.
  const stroke = useRef<Stroke | null>(null);
  const [points, setPoints] = useState<Position[]>([]);

  const toCanvas = (screen: Position) => screenToFlowPosition(screen, { snapToGrid: false });

  function start(event: PointerEvent<HTMLDivElement>) {
    // Un segundo dedo no empieza otro trazo ni estropea el que está en curso.
    if (event.button !== 0 || stroke.current) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Sin captura el trazo sigue funcionando mientras el puntero no salga del lienzo.
    }
    const screen = { x: event.clientX, y: event.clientY };
    stroke.current = { pointerId: event.pointerId, lastScreen: screen, points: [toCanvas(screen)] };
    setPoints(stroke.current.points);
  }

  function extend(event: PointerEvent<HTMLDivElement>) {
    const current = stroke.current;
    if (current?.pointerId !== event.pointerId) return;
    const screen = { x: event.clientX, y: event.clientY };
    if (Math.hypot(screen.x - current.lastScreen.x, screen.y - current.lastScreen.y) < MIN_STEP) return;
    stroke.current = { ...current, lastScreen: screen, points: [...current.points, toCanvas(screen)] };
    setPoints(stroke.current.points);
  }

  /** Termina el trazo en curso; `keep` = agregarlo al diagrama. */
  function finish(event: PointerEvent<HTMLDivElement>, keep: boolean) {
    const current = stroke.current;
    if (current?.pointerId !== event.pointerId) return;
    stroke.current = null;
    setPoints([]);
    const { diagram, addNode } = useDiagramStore.getState();
    const drawing = createDrawing(module, current.points, tip, style);
    if (keep && diagram && drawing) addNode(insideItsContainer(module, diagram, drawing));
  }

  // Lo que se ve al dibujar es la misma figura que quedará.
  const draft = createDrawing(module, points, tip, style);
  const Shape = draft && module.nodeKinds[draft.artifactType]!.component;

  return (
    <>
      <div
        data-testid="pen-layer"
        className="absolute inset-0 z-[5] cursor-crosshair touch-none"
        onPointerDown={start}
        onPointerMove={extend}
        onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)}
      />
      {draft && Shape && (
        <ViewportPortal>
          <div className="pointer-events-none absolute top-0 left-0" style={{ transform: `translate(${draft.position.x}px, ${draft.position.y}px)`, ...draft.size }}>
            <Shape node={draft} selected={false} label={null} />
          </div>
        </ViewportPortal>
      )}
    </>
  );
}
