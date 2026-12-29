import { DEFAULT_FUNCTION_PLOT, DEFAULT_VECTOR_FIELD, FUNCTION_PLOT_PROP_KEY, LOOSE_END_SIZE, LOOSE_END_TYPE, VECTOR_FIELD_PROP_KEY, type Size, type TextMarks } from '@/core/model';
import { braceShape, CalloutShape, DimensionShape, HighlightAreaShape, MarkerShape, signalShape, StickyNoteShape } from './nodes/AnnotationShapes';
import type { EdgeInsets, EdgeKind, NodeKind, PolygonPoints, PropertyDefinition } from '@/core/registry';
import { letterSpacing } from '@/diagrams/shared/letterSpacing';
import { NoteShape } from '@/diagrams/shared/NoteShape';
import { FreeArtifact as F } from './artifactTypes';
import { DrawingShape } from './nodes/DrawingShape';
import {
  CloudShape, CubeShape, CylinderShape, DelayShape, DocumentShape, EllipseShape, LineShape, PERSON_HEIGHT, PersonShape, polygonShape, PredefinedProcessShape, RectangleShape, RoundedRectangleShape, WindowShape,
} from './nodes/FreeShapes';
import { FunctionPlotShape } from './nodes/FunctionPlotShape';
import { VectorFieldShape } from './nodes/VectorFieldShape';
import { LooseEndShape } from './nodes/LooseEndShape';
import { equationShape, textShape } from './nodes/TextShapes';
import {
  braceSide, calloutTail, dimensionDirection, drawingTip, drawingWidth, equationFontSize, headingFontSize, lineDirection, lineStroke, lineTips, middleAlign, shapeAlign, shapeFill, shapeFontSize, shapeStroke, solidFill, textAlign, textColor,
  textFontSize, topAlign, windowBarFill, windowBarTextColor, windowTitle, windowTitleAlign, windowTitleFontSize,
} from './properties';

const base: Omit<NodeKind, 'component' | 'defaultSize'> = {
  defaultLabel: '',
  defaultProps: {},
  hasLabel: true,
  labelCaption: 'Texto',
  resizable: true,
  isContainer: false,
  connectable: true,
  properties: [],
};

const withProperties = (properties: PropertyDefinition[]) => ({
  properties,
  defaultProps: Object.fromEntries(properties.map((property) => [property.key, property.defaultValue])),
});

const figure = {
  ...base,
  ...withProperties([shapeFill, shapeStroke, textColor, shapeFontSize, letterSpacing, shapeAlign, middleAlign]),
  richText: { base: {} },
} satisfies Partial<NodeKind>;

/** Cuánto se mete en su caja una figura sin contorno declarado, en fracciones. */
const insets = (fraction: EdgeInsets) => (size: Size): EdgeInsets => ({
  left: (fraction.left ?? 0) * size.width,
  right: (fraction.right ?? 0) * size.width,
  top: (fraction.top ?? 0) * size.height,
  bottom: (fraction.bottom ?? 0) * size.height,
});

const polygon = (defaultSize: Size, points: PolygonPoints, labelTop?: number): NodeKind => ({
  ...figure,
  component: polygonShape(points, labelTop),
  defaultSize,
  outline: points,
});

const text = (fontSize: typeof textFontSize, glyph: string, marks: TextMarks, defaultSize: Size, defaultLabel: string): NodeKind => ({
  ...base,
  ...withProperties([textColor, fontSize, letterSpacing, textAlign, middleAlign]),
  component: textShape(fontSize, glyph),
  richText: { base: marks, growthPadding: 4 },
  defaultSize,
  defaultLabel,
  attachable: true,
});

const equation = (glyph: string, defaultLabel: string, defaultSize: Size = { width: 200, height: 80 }): NodeKind => ({
  ...base,
  ...withProperties([equationFontSize, letterSpacing]),
  component: equationShape(glyph),
  defaultSize,
  defaultLabel,
  labelCaption: 'Ecuación (LaTeX)',
  labelEditor: 'equation',
  attachable: true,
});

/** Una señal o un trazo: sin texto y con un solo color. */
const signal = (kind: 'check' | 'cross' | 'warning' | 'question', color: string): NodeKind => ({
  ...base,
  ...withProperties([solidFill(color)]),
  component: signalShape(kind, color),
  defaultSize: { width: 32, height: 32 },
  hasLabel: false,
  keepAspectRatio: true,
  outline: 'ellipse',
});

const brace = (form: 'brace' | 'bracket'): NodeKind => ({
  ...base,
  ...withProperties([lineStroke, braceSide]),
  component: braceShape(form),
  defaultSize: { width: 24, height: 140 },
  hasLabel: false,
});

/** Un papel o una zona de color, con el texto arriba a la izquierda. */
const paper = (color: string, stroke: string) => {
  const properties = withProperties([shapeFill, shapeStroke, textColor, shapeFontSize, letterSpacing, textAlign, topAlign]);
  return { ...base, ...properties, defaultProps: { ...properties.defaultProps, fill: color, stroke }, richText: { base: {} } } satisfies Partial<NodeKind>;
};

/** Trazo de muestra para la paleta y Aprender: uno dibujado trae sus propios puntos. */
const SAMPLE_DRAWING = [[0.03, 0.7], [0.15, 0.2], [0.28, 0.15], [0.36, 0.5], [0.42, 0.85], [0.54, 0.8], [0.62, 0.45], [0.72, 0.15], [0.84, 0.3], [0.97, 0.75]];

/** La flecha llega casi al centro de su punta suelta; el resto de la caja solo sirve para agarrarla. */
const LOOSE_END_INSET = 0.45;

/** Las estructuras nacen con cuadritos vacíos (\placeholder) que se rellenan en el editor de ecuaciones. */
export const freeNodeKinds: Record<string, NodeKind> = {
  [F.rectangle]: { ...figure, component: RectangleShape, defaultSize: { width: 150, height: 80 } },
  [F.roundedRectangle]: { ...figure, component: RoundedRectangleShape, defaultSize: { width: 150, height: 80 } },
  [F.square]: { ...figure, component: RectangleShape, defaultSize: { width: 100, height: 100 }, keepAspectRatio: true },
  [F.circle]: { ...figure, component: EllipseShape, defaultSize: { width: 100, height: 100 }, keepAspectRatio: true, outline: 'ellipse' },
  [F.ellipse]: { ...figure, component: EllipseShape, defaultSize: { width: 160, height: 90 }, outline: 'ellipse' },
  [F.triangle]: polygon({ width: 130, height: 110 }, [[0.5, 0], [1, 1], [0, 1]], 0.35),
  [F.rightTriangle]: polygon({ width: 150, height: 110 }, [[0, 0], [1, 1], [0, 1]], 0.4),
  [F.diamond]: polygon({ width: 130, height: 90 }, [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]),
  [F.parallelogram]: polygon({ width: 160, height: 80 }, [[0.2, 0], [1, 0], [0.8, 1], [0, 1]]),
  [F.trapezoid]: polygon({ width: 160, height: 80 }, [[0.2, 0], [0.8, 0], [1, 1], [0, 1]]),
  [F.pentagon]: polygon({ width: 110, height: 105 }, [[0.5, 0], [1, 0.38], [0.81, 1], [0.19, 1], [0, 0.38]]),
  [F.hexagon]: polygon({ width: 130, height: 100 }, [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]]),
  [F.star]: polygon(
    { width: 120, height: 115 },
    [[0.5, 0], [0.62, 0.37], [1, 0.37], [0.69, 0.6], [0.81, 1], [0.5, 0.76], [0.19, 1], [0.31, 0.6], [0, 0.37], [0.38, 0.37]],
    0.08,
  ),
  [F.cylinder]: { ...figure, component: CylinderShape, defaultSize: { width: 110, height: 120 } },
  [F.cloud]: { ...figure, component: CloudShape, defaultSize: { width: 170, height: 100 }, edgeInsets: insets({ left: 0.08, right: 0.08, top: 0.08, bottom: 0.05 }) },
  [F.blockArrow]: polygon({ width: 150, height: 80 }, [[0, 0.25], [0.65, 0.25], [0.65, 0], [1, 0.5], [0.65, 1], [0.65, 0.75], [0, 0.75]]),
  [F.line]: {
    ...base,
    ...withProperties([lineStroke, lineDirection, lineTips]),
    component: LineShape,
    defaultSize: { width: 160, height: 16 },
    hasLabel: false,
    connectable: false,
  },
  [F.document]: { ...figure, component: DocumentShape, defaultSize: { width: 140, height: 90 }, edgeInsets: insets({ bottom: 0.08 }) },
  [F.predefinedProcess]: { ...figure, component: PredefinedProcessShape, defaultSize: { width: 160, height: 80 } },
  [F.manualInput]: polygon({ width: 150, height: 80 }, [[0, 0.25], [1, 0], [1, 1], [0, 1]], 0.15),
  [F.delay]: { ...figure, component: DelayShape, defaultSize: { width: 140, height: 80 } },
  [F.offPage]: polygon({ width: 90, height: 90 }, [[0, 0], [1, 0], [1, 0.6], [0.5, 1], [0, 0.6]]),
  [F.person]: { ...figure, component: PersonShape, defaultSize: { width: 90, height: 110 }, defaultLabel: 'Persona', edgeInsets: insets({ left: 0.12, right: 0.12, bottom: 1 - PERSON_HEIGHT }) },
  [F.window]: {
    ...figure,
    ...withProperties([windowTitle, windowBarFill, windowBarTextColor, windowTitleFontSize, windowTitleAlign, ...figure.properties]),
    component: WindowShape,
    labelCaption: 'Contenido de la pantalla',
    defaultSize: { width: 220, height: 150 },
  },
  [F.functionPlot]: {
    ...base,
    component: FunctionPlotShape,
    defaultSize: { width: 380, height: 260 },
    defaultProps: { [FUNCTION_PLOT_PROP_KEY]: DEFAULT_FUNCTION_PLOT },
    hasLabel: false,
    plotEditor: 'function1d',
  },
  [F.vectorField]: {
    ...base,
    component: VectorFieldShape,
    defaultSize: { width: 380, height: 280 },
    defaultProps: { [VECTOR_FIELD_PROP_KEY]: DEFAULT_VECTOR_FIELD },
    hasLabel: false,
    plotEditor: 'field2d',
  },
  [F.cube]: { ...figure, component: CubeShape, defaultSize: { width: 120, height: 110 } },
  [F.octagon]: polygon({ width: 110, height: 110 }, [[0.3, 0], [0.7, 0], [1, 0.3], [1, 0.7], [0.7, 1], [0.3, 1], [0, 0.7], [0, 0.3]]),
  [F.cross]: polygon({ width: 100, height: 100 }, [[0.33, 0], [0.67, 0], [0.67, 0.33], [1, 0.33], [1, 0.67], [0.67, 0.67], [0.67, 1], [0.33, 1], [0.33, 0.67], [0, 0.67], [0, 0.33], [0.33, 0.33]]),
  [F.chevron]: polygon({ width: 160, height: 70 }, [[0, 0], [0.85, 0], [1, 0.5], [0.85, 1], [0, 1], [0.15, 0.5]]),
  [F.doubleArrow]: polygon({ width: 160, height: 70 }, [[0, 0.5], [0.22, 0], [0.22, 0.25], [0.78, 0.25], [0.78, 0], [1, 0.5], [0.78, 1], [0.78, 0.75], [0.22, 0.75], [0.22, 1]]),
  [F.callout]: {
    ...figure,
    ...withProperties([...figure.properties, calloutTail]),
    component: CalloutShape,
    defaultSize: { width: 180, height: 90 },
    defaultLabel: 'Comentario',
  },
  [F.stickyNote]: { ...paper('yellow', 'plain'), component: StickyNoteShape, defaultSize: { width: 150, height: 130 }, defaultLabel: 'Idea' },
  [F.highlight]: { ...paper('blue', 'blue'), component: HighlightAreaShape, defaultSize: { width: 320, height: 220 }, defaultLabel: 'Área', layer: 'back', previewSize: { width: 160, height: 110 } },
  [F.marker]: {
    ...base,
    ...withProperties([solidFill('plain'), textColor, shapeFontSize]),
    component: MarkerShape,
    defaultSize: { width: 30, height: 30 },
    defaultLabel: '1',
    keepAspectRatio: true,
    outline: 'ellipse',
  },
  [F.drawing]: {
    ...base,
    properties: [drawingTip, lineStroke, drawingWidth],
    defaultProps: { ...withProperties([drawingTip, lineStroke, drawingWidth]).defaultProps, points: SAMPLE_DRAWING },
    component: DrawingShape,
    // Su tamaño real sale de lo dibujado; este solo fija hasta dónde se puede encoger.
    defaultSize: { width: 8, height: 8 },
    previewSize: { width: 120, height: 50 },
    hasLabel: false,
    connectable: false,
    gripOnly: true,
    layer: 'front',
    drawnByHand: true,
  },
  [F.brace]: brace('brace'),
  [F.bracket]: brace('bracket'),
  [F.dimension]: {
    ...base,
    ...withProperties([lineStroke, textColor, shapeFontSize, dimensionDirection]),
    component: DimensionShape,
    defaultSize: { width: 180, height: 24 },
    defaultLabel: '10 cm',
    richText: { base: {} },
    connectable: false,
  },
  [F.checkSignal]: signal('check', 'green'),
  [F.crossSignal]: signal('cross', 'red'),
  [F.warningSignal]: signal('warning', 'orange'),
  [F.questionSignal]: signal('question', 'blue'),
  // Sin ficha ni sitio en la paleta: nace al soltar una flecha en el vacío.
  [LOOSE_END_TYPE]: {
    ...base,
    component: LooseEndShape,
    defaultSize: { width: LOOSE_END_SIZE, height: LOOSE_END_SIZE },
    hasLabel: false,
    resizable: false,
    edgeInsets: insets({ left: LOOSE_END_INSET, right: LOOSE_END_INSET, top: LOOSE_END_INSET, bottom: LOOSE_END_INSET }),
  },
  [F.text]: text(textFontSize, 'T', {}, { width: 180, height: 40 }, 'Texto'),
  [F.heading]: text(headingFontSize, 'H', { bold: true }, { width: 280, height: 50 }, 'Título'),
  [F.note]: { ...base, component: NoteShape, richText: { base: {}, growthPadding: 20 }, defaultSize: { width: 170, height: 80 }, defaultLabel: 'Comentario', secondaryDetail: true, attachable: true },
  [F.equation]: equation('ƒ(x)', ''),
  [F.fraction]: equation('a⁄b', String.raw`\frac{\placeholder{}}{\placeholder{}}`, { width: 100, height: 90 }),
  [F.root]: equation('√x', String.raw`\sqrt{\placeholder{}}`),
  [F.summation]: equation('Σ', String.raw`\sum_{\placeholder{}}^{\placeholder{}}\placeholder{}`, { width: 140, height: 100 }),
  [F.integral]: equation('∫', String.raw`\int_{\placeholder{}}^{\placeholder{}}\placeholder{}\,d\placeholder{}`, { width: 180, height: 100 }),
  [F.limit]: equation('lim', String.raw`\lim_{\placeholder{}\to\placeholder{}}\placeholder{}`, { width: 180, height: 80 }),
  [F.matrix]: equation('[ ⁝ ]', String.raw`\begin{bmatrix}\placeholder{}&\placeholder{}\\\placeholder{}&\placeholder{}\end{bmatrix}`, { width: 140, height: 100 }),
  [F.equationSystem]: equation('{ ⁝', String.raw`\begin{cases}\placeholder{}\\\placeholder{}\end{cases}`, { width: 200, height: 100 }),
  [F.derivative]: equation('dy/dx', String.raw`\frac{d\placeholder{}}{d\placeholder{}}`, { width: 100, height: 90 }),
  [F.secondDerivative]: equation('d²/dx²', String.raw`\frac{d^2\placeholder{}}{d\placeholder{}^2}`, { width: 100, height: 90 }),
  [F.partialDerivative]: equation('∂/∂x', String.raw`\frac{\partial\placeholder{}}{\partial\placeholder{}}`, { width: 100, height: 90 }),
  [F.secondPartial]: equation('∂²/∂x²', String.raw`\frac{\partial^2\placeholder{}}{\partial\placeholder{}^2}`, { width: 110, height: 90 }),
  [F.mixedPartial]: equation('∂²/∂x∂y', String.raw`\frac{\partial^2\placeholder{}}{\partial\placeholder{}\,\partial\placeholder{}}`, { width: 120, height: 90 }),
  [F.gradient]: equation('∇f', String.raw`\nabla\placeholder{}`, { width: 90, height: 60 }),
  [F.indefiniteIntegral]: equation('∫ dx', String.raw`\int\placeholder{}\,d\placeholder{}`, { width: 130, height: 90 }),
  [F.doubleIntegral]: equation('∬', String.raw`\iint_{\placeholder{}}\placeholder{}\,d\placeholder{}\,d\placeholder{}`, { width: 190, height: 90 }),
  [F.contourIntegral]: equation('∮', String.raw`\oint_{\placeholder{}}\placeholder{}\,d\placeholder{}`, { width: 150, height: 90 }),
  [F.product]: equation('Π', String.raw`\prod_{\placeholder{}}^{\placeholder{}}\placeholder{}`, { width: 120, height: 110 }),
  [F.power]: equation('xⁿ', String.raw`\placeholder{}^{\placeholder{}}`, { width: 80, height: 60 }),
  [F.subscript]: equation('xᵢ', String.raw`\placeholder{}_{\placeholder{}}`, { width: 80, height: 60 }),
  [F.logarithm]: equation('log', String.raw`\log_{\placeholder{}}\!\left(\placeholder{}\right)`, { width: 130, height: 60 }),
  [F.functionCall]: equation('f(x)', String.raw`\placeholder{}\!\left(\placeholder{}\right)`, { width: 100, height: 60 }),
  [F.vector]: equation('v⃗', String.raw`\vec{\placeholder{}}`, { width: 60, height: 60 }),
  [F.determinant]: equation('| ⁝ |', String.raw`\begin{vmatrix}\placeholder{}&\placeholder{}\\\placeholder{}&\placeholder{}\end{vmatrix}`, { width: 130, height: 100 }),
  [F.piecewise]: equation('f { ⁝', String.raw`\placeholder{}=\begin{cases}\placeholder{}&\placeholder{}\\\placeholder{}&\placeholder{}\end{cases}`, { width: 200, height: 100 }),
  [F.binomial]: equation('(n k)', String.raw`\binom{\placeholder{}}{\placeholder{}}`, { width: 90, height: 90 }),
  [F.quadraticFormula]: equation('x₁,₂', String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, { width: 220, height: 90 }),
  [F.sigmoid]: equation('σ(z)', String.raw`\sigma(z)=\frac{1}{1+e^{-z}}`, { width: 180, height: 90 }),
};

const connector = (dashed: boolean, arrow: EdgeKind['arrow']): EdgeKind => ({ dashed, arrow, text: 'label' });

export const freeEdgeKinds: Record<string, EdgeKind> = {
  [F.arrow]: connector(false, 'filled'),
  [F.plainLine]: connector(false, null),
  [F.dashedArrow]: connector(true, 'open'),
  [F.dashedLine]: connector(true, null),
};
