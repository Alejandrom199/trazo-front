import type { Position, Template } from '@/core/model';
import { FreeArtifact as F } from './artifactTypes';
import { createFreeBuilder, type FreeTools } from './templateBuilder';

const tex = String.raw;

/**
 * Respuesta del lazo a un escalón unitario: [segundos, velocidad]. Sale de simular el motor y
 * las ganancias que muestra el ejemplo, con el filtro ideal; si cambian, hay que volver a calcularla.
 */
const STEP_RESPONSE = [
  [0.04, 0.26], [0.08, 0.516], [0.13, 0.775], [0.19, 0.97], [0.25, 1.057], [0.305, 1.076], [0.4, 1.051], [0.5, 1.018], [0.65, 1], [0.85, 1.002],
] as const;
const SETTLING_TIME = 0.49;

/** La gráfica: dónde está su origen y cuántos píxeles mide un segundo y una unidad de velocidad. */
const PLOT = { x: 900, y: 1120, perSecond: 500, perUnit: 260 };
const plot = (time: number, speed: number): Position => ({ x: PLOT.x + time * PLOT.perSecond, y: Math.round(PLOT.y - speed * PLOT.perUnit) });

/** Un punto pequeño, centrado, del que salen o al que llegan los trazos de la gráfica. */
const DOT = 10;
const dotAt = ({ x, y }: Position): Position => ({ x: x - DOT / 2, y: y - DOT / 2 });

/** Control PID de velocidad de un motor: el lazo de bloques, el modelo físico y su respuesta. */
export function motorControl(tools: FreeTools): Template {
  const builder = createFreeBuilder(tools);
  const { node, build } = builder;

  node(F.heading, 'Control PID de un motor de corriente continua', { x: 0, y: 0 }, { size: { width: 760, height: 50 } });
  drawLoop(builder);
  drawModel(builder);
  drawResponse(builder);

  return build({
    id: 'free.motor-control',
    name: 'Control PID de un motor',
    description: 'Ingeniería de control en una sola vista: el lazo cerrado, las ecuaciones del motor en el tiempo, en Laplace y en espacio de estados, y la respuesta al escalón.',
    difficulty: 'avanzado',
    learningGoals: [F.highlight, F.circle, F.parallelogram, F.predefinedProcess, F.cloud, F.equation, F.brace, F.dimension, F.callout, F.arrow, F.dashedLine],
  });
}

/** Fondo de cada área: apenas un tinte, para que lo de encima se lea en tema claro y oscuro. */
const AREA_TINT = { gray: 'rgba(125, 125, 140, 0.08)', orange: 'rgba(235, 130, 40, 0.09)', blue: 'rgba(50, 120, 235, 0.08)' };

type Builder = ReturnType<typeof createFreeBuilder>;

/** Arriba: la señal recorre el lazo de izquierda a derecha y vuelve medida por debajo. */
function drawLoop({ node, rich, connect }: Builder): void {
  const block = { fontSize: 15 };
  const junction = { width: 60, height: 60 };
  const branch = { width: 48, height: 48 };

  node(F.highlight, '1. Lazo cerrado de velocidad', { x: 0, y: 90 }, { size: { width: 1610, height: 550 }, props: { fill: AREA_TINT.gray, stroke: 'gray' } });
  const reference = rich(F.parallelogram, [{ equation: tex`\omega_{ref}` }], { x: 30, y: 285 }, { width: 130, height: 70 }, { fill: 'teal', fontSize: 18 });
  const compare = rich(F.circle, [{ equation: tex`\Sigma` }], { x: 225, y: 290 }, junction, { fontSize: 20 });
  const error = rich(F.circle, [{ equation: 'e' }], { x: 345, y: 296 }, branch, { fill: 'red', fontSize: 17 });
  const proportional = rich(F.rectangle, [{ text: 'Proporcional\n' }, { equation: tex`K_p\,e(t)` }], { x: 470, y: 135 }, { width: 210, height: 95 }, { ...block, fill: 'blue' });
  const integral = rich(F.rectangle, [{ text: 'Integral\n' }, { equation: tex`K_i\int_0^t e(\tau)\,d\tau` }], { x: 470, y: 272.5 }, { width: 210, height: 95 }, { ...block, fill: 'green' });
  const derivative = rich(F.rectangle, [{ text: 'Derivativo\n' }, { equation: tex`K_d\,\frac{de(t)}{dt}` }], { x: 470, y: 410 }, { width: 210, height: 95 }, { ...block, fill: 'purple' });
  const add = rich(F.circle, [{ equation: tex`\Sigma` }], { x: 745, y: 290 }, junction, { fontSize: 20 });
  const driver = node(F.predefinedProcess, 'PWM y puente H', { x: 870, y: 280 }, { size: { width: 150, height: 80 }, props: { fill: 'yellow' } });
  const motor = rich(F.roundedRectangle, [{ text: 'Motor CC\n', bold: true }, { equation: tex`G(s)=\frac{\Omega(s)}{V(s)}` }], { x: 1085, y: 265 }, { width: 210, height: 110 }, { ...block, fill: 'orange' });
  const load = rich(F.cloud, [{ text: 'Carga ' }, { equation: 'T_L' }], { x: 1105, y: 115 }, { width: 170, height: 90 }, { ...block, fill: 'red' });
  const speed = rich(F.circle, [{ equation: tex`\omega` }], { x: 1351, y: 296 }, branch, { fill: 'teal', fontSize: 17 });
  const output = rich(F.parallelogram, [{ text: 'Velocidad\ndel eje' }], { x: 1455, y: 285 }, { width: 140, height: 70 }, { fill: 'teal' });
  const encoder = node(F.cylinder, 'Codificador', { x: 1125, y: 520 }, { size: { width: 130, height: 90 }, props: { fill: 'gray' } });
  const filter = rich(F.hexagon, [{ text: 'Filtro\n' }, { equation: tex`H(s)=\frac{1}{\tau_f s+1}` }], { x: 725, y: 520 }, { width: 250, height: 90 }, block);

  connect(reference, compare, '+');
  connect(compare, error);
  connect(error, proportional, undefined, { sides: { source: 'top', target: 'left' }, props: { color: 'blue' } });
  connect(error, integral, undefined, { props: { color: 'green' } });
  connect(error, derivative, undefined, { sides: { source: 'bottom', target: 'left' }, props: { color: 'purple' } });
  connect(proportional, add, undefined, { sides: { source: 'right', target: 'top' }, props: { color: 'blue' } });
  connect(integral, add, undefined, { props: { color: 'green' } });
  connect(derivative, add, undefined, { sides: { source: 'right', target: 'bottom' }, props: { color: 'purple' } });
  connect(add, driver, 'u(t)');
  connect(driver, motor, 'V(t)');
  connect(load, motor, undefined, { artifactType: F.dashedArrow, props: { color: 'red' } });
  connect(motor, speed);
  connect(speed, output);
  connect(speed, encoder, undefined, { sides: { source: 'bottom', target: 'right' } });
  connect(encoder, filter, 'pulsos');
  connect(filter, compare, '− ωₘ', { sides: { source: 'left', target: 'bottom' } });
}

/** Abajo a la izquierda: de las leyes físicas a la función de transferencia y al espacio de estados. */
function drawModel({ node, rich }: Builder): void {
  node(F.highlight, '2. Modelo del motor', { x: 0, y: 690 }, { size: { width: 780, height: 560 }, props: { fill: AREA_TINT.orange, stroke: 'orange' } });
  node(F.equation, tex`V(t)=R\,i+L\frac{di}{dt}+K_e\,\omega`, { x: 30, y: 740 }, { size: { width: 370, height: 70 }, props: { fontSize: 19 } });
  node(F.equation, tex`J\frac{d\omega}{dt}=K_t\,i-b\,\omega-T_L`, { x: 30, y: 845 }, { size: { width: 370, height: 70 }, props: { fontSize: 19 } });
  node(F.brace, '', { x: 432, y: 740 }, { size: { width: 24, height: 175 }, props: { side: 'left' } });
  node(F.equation, tex`G(s)=\frac{K_t}{(Ls+R)(Js+b)+K_tK_e}`, { x: 488, y: 780 }, { size: { width: 275, height: 95 }, props: { fontSize: 16 } });
  node(F.equation, tex`\frac{d}{dt}\begin{bmatrix}i\\\omega\end{bmatrix}=\begin{bmatrix}-\frac{R}{L}&-\frac{K_e}{L}\\[6pt]\frac{K_t}{J}&-\frac{b}{J}\end{bmatrix}\begin{bmatrix}i\\\omega\end{bmatrix}+\begin{bmatrix}\frac{1}{L}\\0\end{bmatrix}V`, { x: 30, y: 946 }, { size: { width: 720, height: 118 }, props: { fontSize: 18 } });
  rich(
    F.document,
    [
      { text: 'Parámetros del motor\n', bold: true },
      { equation: tex`R=1\,\Omega,\;\; L=0.5\,\mathrm{H},\;\; J=0.01\,\mathrm{kg\,m^2}` }, { text: '\n' },
      { equation: tex`b=0.1\,\mathrm{N\,m\,s},\;\; K_t=K_e=0.01` },
    ],
    { x: 30, y: 1095 }, { width: 420, height: 130 }, { fontSize: 14 },
  );
  rich(
    F.stickyNote,
    [{ text: 'Ganancias\n', bold: true }, { equation: tex`K_p=75` }, { text: '\n' }, { equation: tex`K_i=150` }, { text: '\n' }, { equation: tex`K_d=3` }],
    { x: 490, y: 1095 }, { width: 200, height: 130 }, { fontSize: 14 },
  );
}

/** Abajo a la derecha: la gráfica, dibujada con flechas y una curva que pasa por los puntos simulados. */
function drawResponse({ node, connect }: Builder): void {
  const dot = (at: Position, fill = 'plain') => node(F.circle, '', dotAt(at), { size: { width: DOT, height: DOT }, props: { fill } });
  const lastTime = 1.08;

  node(F.highlight, '3. Respuesta al escalón unitario', { x: 830, y: 690 }, { size: { width: 780, height: 560 }, props: { fill: AREA_TINT.blue, stroke: 'blue' } });
  const origin = dot(plot(0, 0));
  const speedAxis = node(F.equation, tex`\omega(t)`, { x: PLOT.x - 35, y: 735 }, { size: { width: 70, height: 40 }, props: { fontSize: 18 } });
  const timeAxis = node(F.equation, tex`t\,(s)`, { x: 1530, y: PLOT.y - 20 }, { size: { width: 60, height: 40 }, props: { fontSize: 18 } });
  connect(origin, speedAxis, undefined, { sides: { source: 'top', target: 'bottom' } });
  connect(origin, timeAxis, undefined, { sides: { source: 'right', target: 'left' } });

  const target = dot(plot(0, 1), 'red');
  const targetValue = node(F.equation, '1', { x: 1530, y: plot(0, 1).y - 20 }, { size: { width: 40, height: 40 }, props: { fontSize: 18 } });
  connect(target, targetValue, undefined, { artifactType: F.dashedLine, props: { color: 'red' } });

  const end = dot(plot(lastTime, 1), 'blue');
  connect(end, origin, undefined, {
    artifactType: F.plainLine, routing: 'curved', props: { color: 'blue' },
    waypoints: STEP_RESPONSE.map(([time, speed]) => plot(time, speed)).reverse(),
  });

  node(F.callout, 'Sobrepaso: 7,6 % a los 0,31 s', { x: 1090, y: 740 }, { size: { width: 240, height: 70 }, props: { fill: 'yellow', tail: 'bottomLeft' } });
  node(F.dimension, 'Se estabiliza en 0,49 s', { x: PLOT.x, y: 1165 }, { size: { width: Math.round(SETTLING_TIME * PLOT.perSecond), height: 24 } });
  node(F.equation, tex`M_p=\frac{\omega_{max}-\omega_{\infty}}{\omega_{\infty}}`, { x: 1165, y: 895 }, { size: { width: 230, height: 75 }, props: { fontSize: 18 } });
  const goals = ['Sobrepaso menor que 10 %', 'Estable en menos de 0,6 s'];
  goals.forEach((goal, index) => {
    const y = 1005 + index * 62;
    node(F.checkSignal, '', { x: 1165, y });
    node(F.text, goal, { x: 1229, y }, { size: { width: 240, height: 32 } });
  });
}
