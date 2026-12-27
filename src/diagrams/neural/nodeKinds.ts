import type { EdgeKind, NodeKind, PropertyDefinition } from '@/core/registry';
import { NoteShape } from '@/diagrams/shared/NoteShape';
import { NeuralArtifact as N } from './artifactTypes';
import { LayerShape } from './nodes/LayerShape';
import { lessonStep } from './lessonCard';
import { LessonCardShape } from './nodes/LessonCardShape';
import { ErrorShape, NeuronShape, TruthTableShape } from './nodes/NeuronShapes';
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
  [N.neuron]: { ...layer('Neurona', [P.neuronValue, P.neuronActivation, P.bias]), component: NeuronShape, defaultSize: { width: 120, height: 120 }, keepAspectRatio: true, outline: 'ellipse', previewSize: { width: 30, height: 30 } },
  [N.neuronError]: { ...layer('Error', [P.learningRate]), component: ErrorShape, defaultSize: { width: 90, height: 90 }, keepAspectRatio: true, outline: 'ellipse', previewSize: { width: 30, height: 30 } },
  [N.lesson]: { ...layer('Paso a paso', [lessonStep]), component: LessonCardShape, defaultSize: { width: 720, height: 330 }, connectable: false, previewSize: { width: 60, height: 26 } },
  [N.truthTable]: { ...layer('Tabla'), component: TruthTableShape, defaultSize: { width: 170, height: 170 }, connectable: false, propertiesFirst: false },
  [N.note]: { ...layer('Comentario'), component: NoteShape, defaultSize: { width: 180, height: 80 }, propertiesFirst: false, secondaryDetail: true },
};

export const neuralEdgeKinds: Record<string, EdgeKind> = {
  [N.dataFlow]: { dashed: false, arrow: 'filled', text: 'label' },
  [N.weight]: { dashed: false, arrow: 'filled', text: 'label', textCaption: 'Peso', defaultRouting: 'straight' },
  [N.target]: { dashed: false, arrow: 'filled', text: 'label', textCaption: 'Respuesta correcta (y)', defaultRouting: 'straight' },
  [N.annotationLink]: { dashed: true, arrow: null, text: null, secondaryDetail: true, defaultRouting: 'straight' },
};
