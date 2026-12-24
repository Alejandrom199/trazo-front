import { useReactFlow } from '@xyflow/react';
import { useCallback } from 'react';
import type { Position } from '@/core/model';

/**
 * Punto del lienzo que hay justo bajo el puntero. `screenToFlowPosition` lo ajusta por
 * defecto a la cuadrícula: con celdas grandes, eso cae lejos de donde está el ratón.
 */
export function useExactPointer(): (pointer: { clientX: number; clientY: number }) => Position {
  const { screenToFlowPosition } = useReactFlow();
  return useCallback(({ clientX, clientY }) => screenToFlowPosition({ x: clientX, y: clientY }, { snapToGrid: false }), [screenToFlowPosition]);
}
