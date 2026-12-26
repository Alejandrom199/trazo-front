import type { EdgeKind, NodeKind, PropertyDefinition } from '@/core/registry';
import { NoteShape } from '@/diagrams/shared/NoteShape';
import { NeuralArtifact as N } from './artifactTypes';
import { LayerShape } from './nodes/LayerShape';
import * as P from './properties';

export const LAYER_SIZE = { width: 180, height: 76 };

function layer(defaultLabel: string, properties: PropertyDefinition[] = []): NodeKind {
  return {
    component: LayerShape,
    defaultSize: LAYER_SIZE,
    defaultLabel,
    defaultProps: Object.fromEntries(properties.map((property) => [property.key, property.defaultValue])),
    hasLabel: true,
    resizable: true,
    isContainer: false,
    connectable: true,
    properties,
    propertiesFirst: true,
  };
}

export const neuralNodeKinds: Record<string, NodeKind> = {
  [N.input]: layer('Entrada', [P.inputShape]),
  [N.output]: layer('Salida'),
  [N.loss]: layer('Pérdida', [P.lossFunction, P.optimizer]),
  [N.dense]: layer('Densa', [P.units, P.activation]),
  [N.conv]: layer('Convolución', [P.filters, P.kernel, P.stride, P.padding, P.activation]),
  [N.pooling]: layer('Agrupar', [P.poolingMode, P.poolSize]),
  [N.flatten]: layer('Aplanar'),
  [N.upsample]: layer('Ampliar', [P.upsampleFactor]),
  [N.embedding]: layer('Incrustar', [P.vocabulary, P.dimensions, P.positions]),
  [N.recurrent]: layer('Recurrente', [P.cell, P.recurrentUnits, P.returns]),
  [N.attention]: layer('Atención', [P.heads]),
  [N.activation]: layer('Activación', [P.activationFunction]),
  [N.normalization]: layer('Normalizar', [P.normalizationKind]),
  [N.dropout]: layer('Dropout', [P.dropRate]),
  [N.add]: layer('Sumar'),
  [N.concat]: layer('Concatenar'),
  [N.note]: { ...layer('Comentario'), component: NoteShape, defaultSize: { width: 180, height: 80 }, propertiesFirst: false, secondaryDetail: true },
};

export const neuralEdgeKinds: Record<string, EdgeKind> = {
  [N.dataFlow]: { dashed: false, arrow: 'filled', text: 'label' },
  [N.annotationLink]: { dashed: true, arrow: null, text: null, secondaryDetail: true, defaultRouting: 'straight' },
};
