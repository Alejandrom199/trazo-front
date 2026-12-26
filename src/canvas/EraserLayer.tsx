import { useReactFlow } from '@xyflow/react';
import { useRef, useState, type PointerEvent } from 'react';
import type { Position } from '@/core/model';
import { useDiagramStore } from '@/core/store/diagramStore';
import { drawingsTouched } from './drawingActions';

/** Radio del borrador, en píxeles de pantalla: el mismo tamaño aunque se acerque o se aleje el lienzo. */
const RADIUS = 10;
const CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="${RADIUS}" fill="white" fill-opacity=".55" stroke="#71717a" stroke-width="1.5"/></svg>`,
)}") 12 12, crosshair`;

interface Pass {
  pointerId: number;
  /** En coordenadas del lienzo. */
  last: Position;
  touched: Set<string>;
}

/**
 * Capa del borrador: encima del lienzo, quita los trazos a mano por los que pasa, enteros.
 * Mientras se arrastra solo se atenúan; al soltar se borran juntos, en un paso de deshacer.
 */
export function EraserLayer() {
  const { screenToFlowPosition, getZoom } = useReactFlow();
  // La pasada va en un ref (los eventos llegan más rápido que los renders); el estado solo redibuja.
  const pass = useRef<Pass | null>(null);
  const [fading, setFading] = useState<string[]>([]);

  const toCanvas = (event: PointerEvent) => screenToFlowPosition({ x: event.clientX, y: event.clientY }, { snapToGrid: false });

  function rub(current: Pass, to: Position) {
    const { diagram } = useDiagramStore.getState();
    if (!diagram) return;
    const before = current.touched.size;
    for (const id of drawingsTouched(diagram, current.last, to, RADIUS / getZoom())) current.touched.add(id);
    current.last = to;
    if (current.touched.size !== before) setFading([...current.touched]);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    // Un segundo dedo no empieza otra pasada.
    if (event.button !== 0 || pass.current) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Sin captura sigue funcionando mientras el puntero no salga del lienzo.
    }
    const at = toCanvas(event);
    pass.current = { pointerId: event.pointerId, last: at, touched: new Set() };
    rub(pass.current, at);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (pass.current?.pointerId === event.pointerId) rub(pass.current, toCanvas(event));
  }

  /** Termina la pasada; `erase` = borrar lo que tocó. */
  function finish(event: PointerEvent<HTMLDivElement>, erase: boolean) {
    const current = pass.current;
    if (current?.pointerId !== event.pointerId) return;
    pass.current = null;
    setFading([]);
    if (erase && current.touched.size > 0) useDiagramStore.getState().removeElements({ nodeIds: [...current.touched], edgeIds: [] });
  }

  return (
    <>
      {fading.length > 0 && <style>{`${fading.map((id) => `.react-flow__node[data-id="${CSS.escape(id)}"]`).join(',')}{opacity:.25}`}</style>}
      <div
        data-testid="eraser-layer"
        className="absolute inset-0 z-[5] touch-none"
        style={{ cursor: CURSOR }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)}
      />
    </>
  );
}
