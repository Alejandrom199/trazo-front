import type { ArtifactCategory, ArtifactDefinition } from '@/core/model';
import { FreeArtifact as F } from './artifactTypes';

interface FreeArtifactSpec {
  type: string;
  category: ArtifactCategory;
  name: string;
  /** Cómo se ve. */
  notation: string;
  whatFor: string;
  example: string;
}

const LATEX_TIP = 'Haz doble clic para abrir el editor: eliges estructuras y símbolos y rellenas los cuadritos, o escribes LaTeX.';

/** En un lienzo libre las piezas no tienen un significado fijo: la ficha cuenta para qué suelen usarse. */
function define(spec: FreeArtifactSpec): ArtifactDefinition {
  const isEquation = spec.category === 'ecuación';
  return {
    ...spec,
    diagramType: 'free',
    umlName: '',
    whatIs: isEquation ? `${spec.notation} ${LATEX_TIP}` : `${spec.notation} Significa lo que tú decidas.`,
    whyExists: spec.whatFor,
    whenToUse: [spec.whatFor],
    whenNotToUse: ['Si dibujas un diagrama UML o un MER completo: su propio tipo de diagrama revisa las reglas por ti.'],
    rules: ['No tiene reglas: se conecta con cualquier otro elemento.'],
    commonMistakes: isEquation
      ? ['Dejar un cuadrito □ sin rellenar: también sale al exportar.']
      : ['Usar la misma forma para ideas distintas: quien lo lea supondrá que son lo mismo.'],
    relatedArtifacts: [],
    connectionRules: { minIn: 0, maxIn: null, minOut: 0, maxOut: null },
  };
}

const figure = (type: string, name: string, notation: string, whatFor: string, example: string) => define({ type, category: 'forma', name, notation, whatFor, example });
const equation = (type: string, name: string, notation: string, whatFor: string, example: string) => define({ type, category: 'ecuación', name, notation, whatFor, example });
/** Piezas que la paleta muestra juntas. */
const grouped = (subgroup: string, artifacts: ArtifactDefinition[]): ArtifactDefinition[] => artifacts.map((artifact) => ({ ...artifact, subgroup }));
const annotation = (type: string, name: string, notation: string, whatFor: string, example: string) => define({ type, category: 'anotación', name, notation, whatFor, example });
const connector = (type: string, name: string, notation: string, whatFor: string, example: string) => define({ type, category: 'conector', name, notation, whatFor, example });

export const freeArtifacts: ArtifactDefinition[] = [
  figure(F.rectangle, 'Rectángulo', 'Un rectángulo con texto dentro.', 'Representar un paso, un bloque o una idea.', 'Recibir pedido'),
  figure(F.roundedRectangle, 'Rectángulo redondo', 'Un rectángulo de esquinas redondeadas.', 'Distinguir un segundo tipo de bloque, como inicio y fin.', 'Inicio'),
  figure(F.square, 'Cuadrado', 'Un cuadrado; al redimensionarlo sigue siéndolo.', 'Dibujar geometría o bloques iguales.', 'Área = l²'),
  figure(F.circle, 'Círculo', 'Un círculo; al redimensionarlo sigue siéndolo.', 'Dibujar geometría, conjuntos o nodos de un grafo.', 'Conjunto A'),
  figure(F.ellipse, 'Elipse', 'Una elipse con texto dentro.', 'Destacar una idea central o un conjunto.', 'Tema principal'),
  figure(F.triangle, 'Triángulo', 'Un triángulo isósceles.', 'Dibujar geometría o una jerarquía.', 'Pirámide de prioridades'),
  figure(F.rightTriangle, 'Triángulo rectángulo', 'Un triángulo con el ángulo recto abajo a la izquierda.', 'Explicar trigonometría o el teorema de Pitágoras.', 'Catetos a y b, hipotenusa c'),
  figure(F.diamond, 'Rombo', 'Un rombo con texto dentro.', 'Marcar una pregunta o una decisión.', '¿Hay stock?'),
  figure(F.parallelogram, 'Paralelogramo', 'Un rectángulo inclinado.', 'Representar entradas y salidas de datos.', 'Leer edad'),
  figure(F.trapezoid, 'Trapecio', 'Un cuadrilátero más angosto arriba.', 'Dibujar geometría o una operación manual.', 'Revisión manual'),
  figure(F.pentagon, 'Pentágono', 'Un polígono de cinco lados.', 'Dibujar geometría o un tipo de bloque propio.', 'Hito'),
  figure(F.hexagon, 'Hexágono', 'Un polígono de seis lados.', 'Representar una preparación o un servicio.', 'Servicio de pagos'),
  figure(F.star, 'Estrella', 'Una estrella de cinco puntas.', 'Llamar la atención sobre algo importante.', 'Meta'),
  figure(F.cylinder, 'Cilindro', 'Un cilindro con su tapa.', 'Representar una base de datos o un almacén.', 'Clientes'),
  figure(F.cloud, 'Nube', 'El contorno de una nube.', 'Representar internet o un servicio externo.', 'Internet'),
  figure(F.blockArrow, 'Flecha gruesa', 'Una flecha ancha con texto dentro.', 'Indicar un avance o una transformación.', 'Fase 2'),
  figure(F.line, 'Línea suelta', 'Una línea que no une nada, con o sin puntas.', 'Dibujar ejes, separadores o cotas.', 'Eje x'),
  ...grouped('Diagrama de flujo', [
    figure(F.document, 'Documento', 'Un rectángulo con el borde inferior ondulado.', 'Representar un informe, una factura o cualquier documento.', 'Factura'),
    figure(F.predefinedProcess, 'Proceso definido', 'Un rectángulo con dos barras laterales.', 'Remitir a un proceso que se explica en otra parte.', 'Validar identidad'),
    figure(F.manualInput, 'Entrada manual', 'Un cuadrilátero con el borde superior inclinado.', 'Mostrar un dato que escribe una persona.', 'Escribir la clave'),
    figure(F.delay, 'Espera', 'Un rectángulo con el lado derecho redondo.', 'Marcar un tiempo de espera.', '24 horas'),
    figure(F.offPage, 'Conector de página', 'Un pentágono que apunta hacia abajo.', 'Indicar que el flujo sigue en otra página o dibujo.', 'Sigue en B'),
  ]),
  ...grouped('Más figuras', [
    figure(F.person, 'Persona', 'Una silueta con su nombre debajo.', 'Mostrar quién participa.', 'Cliente'),
    figure(F.window, 'Ventana', 'El marco de una ventana con su barra de título.', 'Bocetar una pantalla o una página web.', 'Inicio de sesión'),
    figure(F.cube, 'Cubo', 'Un cubo en perspectiva.', 'Representar un equipo, un paquete o un volumen.', 'Servidor'),
    figure(F.octagon, 'Octágono', 'Un polígono de ocho lados.', 'Marcar una detención o dibujar geometría.', 'Alto'),
    figure(F.cross, 'Cruz', 'Una cruz de brazos iguales.', 'Representar salud, una suma o un punto de unión.', 'Urgencias'),
    figure(F.chevron, 'Etapa', 'Una banda que apunta a la derecha.', 'Encadenar las etapas de un proceso o de un plan.', 'Diseño'),
    figure(F.doubleArrow, 'Flecha doble', 'Una flecha ancha con dos puntas.', 'Mostrar un intercambio o una equivalencia.', 'Sincroniza'),
  ]),
  ...grouped('Gráficas', [
    figure(F.functionPlot, 'Gráfica de funciones', 'Un plano cartesiano interactivo con una o varias curvas y = f(x).', 'Graficar funciones, tangentes, integrales, raíces y parámetros con sliders.', 'a * sin(x)'),
    figure(F.vectorField, 'Campo y gradiente', 'Curvas de nivel, mapa de calor, derivadas parciales y campo de gradiente ∇f(x, y).', 'Visualizar derivadas parciales, Hessiana y descenso por gradiente en 2D.', 'sin(x) * cos(y)'),
  ]),
  annotation(F.callout, 'Globo', 'Un globo de diálogo cuyo pico señala un punto.', 'Comentar algo concreto del dibujo.', 'Aquí se pierde el pedido'),
  annotation(F.stickyNote, 'Nota adhesiva', 'Un papel de color con la esquina levantada.', 'Juntar ideas, dudas o pendientes.', 'Preguntar a ventas'),
  annotation(F.highlight, 'Área resaltada', 'Una zona de color con borde discontinuo, detrás de todo.', 'Agrupar a la vista varios elementos.', 'Primera versión'),
  annotation(F.marker, 'Número', 'Un círculo de color con un número o una letra.', 'Ordenar pasos o remitir a una explicación.', '1'),
  annotation(F.brace, 'Llave', 'Una llave que abarca lo que tiene a un lado.', 'Agrupar varios elementos bajo una misma explicación.', 'Costos fijos'),
  annotation(F.bracket, 'Corchete', 'Un corchete que abarca lo que tiene a un lado.', 'Delimitar un tramo del dibujo.', 'Fase 1'),
  annotation(F.dimension, 'Cota', 'Una medida entre dos topes, con su valor en medio.', 'Acotar un largo, un plazo o una distancia.', '12 cm'),
  annotation(F.drawing, 'Trazo a mano', 'Una línea dibujada con la pluma o el marcador (tecla P).', 'Encerrar, subrayar o bocetar algo a mano alzada.', 'Un círculo alrededor del error'),
  ...grouped('Señales', [
    annotation(F.checkSignal, 'Correcto', 'Un visto bueno en un círculo verde.', 'Marcar lo que está bien o terminado.', 'Aprobado'),
    annotation(F.crossSignal, 'Incorrecto', 'Una equis en un círculo rojo.', 'Marcar un error o algo descartado.', 'Descartado'),
    annotation(F.warningSignal, 'Atención', 'Un signo de exclamación en un círculo naranja.', 'Avisar de un riesgo.', 'Cuello de botella'),
    annotation(F.questionSignal, 'Duda', 'Un signo de interrogación en un círculo azul.', 'Marcar lo que falta por decidir.', 'Por confirmar'),
  ]),
  define({ type: F.text, category: 'texto', name: 'Texto', notation: 'Texto sin figura alrededor.', whatFor: 'Escribir una explicación en cualquier parte del lienzo.', example: 'Datos de 2026' }),
  define({ type: F.heading, category: 'texto', name: 'Título', notation: 'Texto grande y en negrita.', whatFor: 'Nombrar el dibujo o una de sus partes.', example: 'Arquitectura propuesta' }),
  define({ type: F.note, category: 'texto', name: 'Nota', notation: 'Un papel con la esquina doblada.', whatFor: 'Comentar un elemento sin que forme parte del dibujo.', example: 'Pendiente de confirmar' }),
  equation(F.equation, 'Ecuación', 'Cualquier fórmula.', 'Escribir una ecuación desde cero.', 'E = mc^2'),
  ...grouped('Básicas', [
    equation(F.fraction, 'Fracción', 'Un numerador sobre un denominador.', 'Escribir cocientes y razones.', String.raw`\frac{a}{b}`),
    equation(F.root, 'Raíz', 'Una expresión bajo un radical.', 'Escribir raíces cuadradas o de otro índice.', String.raw`\sqrt[3]{x}`),
    equation(F.power, 'Potencia', 'Una base con su exponente.', 'Escribir potencias.', String.raw`x^{n}`),
    equation(F.subscript, 'Subíndice', 'Un símbolo con un índice abajo.', 'Numerar variables.', String.raw`x_{i}`),
    equation(F.binomial, 'Binomio', 'Dos números, uno sobre otro, entre paréntesis.', 'Contar combinaciones.', String.raw`\binom{n}{k}`),
  ]),
  ...grouped('Derivadas', [
    equation(F.derivative, 'Derivada', 'Una derivada como cociente de diferenciales.', 'Expresar cómo cambia una función.', String.raw`\frac{dy}{dx}`),
    equation(F.secondDerivative, 'Segunda derivada', 'La derivada de la derivada.', 'Expresar aceleración o concavidad.', String.raw`\frac{d^2y}{dx^2}`),
    equation(F.partialDerivative, 'Derivada parcial', 'Una derivada con el signo ∂.', 'Derivar respecto a una sola variable de varias.', String.raw`\frac{\partial f}{\partial x}`),
    equation(F.secondPartial, 'Segunda parcial', 'La derivada parcial de segundo orden.', 'Escribir ecuaciones de calor o de onda.', String.raw`\frac{\partial^2 u}{\partial x^2}`),
    equation(F.mixedPartial, 'Parcial mixta', 'Una derivada parcial respecto a dos variables.', 'Escribir matrices hessianas.', String.raw`\frac{\partial^2 f}{\partial x\,\partial y}`),
    equation(F.gradient, 'Gradiente', 'El signo nabla delante de una función.', 'Indicar la dirección de mayor aumento.', String.raw`\nabla f`),
  ]),
  ...grouped('Integrales', [
    equation(F.integral, 'Integral', 'El signo de integral con sus límites.', 'Escribir áreas y acumulados.', String.raw`\int_{0}^{1} x^2\,dx`),
    equation(F.indefiniteIntegral, 'Integral indefinida', 'El signo de integral sin límites.', 'Escribir antiderivadas.', String.raw`\int x^2\,dx`),
    equation(F.doubleIntegral, 'Integral doble', 'Dos signos de integral sobre una región.', 'Calcular volúmenes y áreas.', String.raw`\iint_{R} f(x,y)\,dx\,dy`),
    equation(F.contourIntegral, 'Integral de contorno', 'Un signo de integral con un círculo.', 'Integrar sobre una curva cerrada.', String.raw`\oint_{C} F\,dr`),
  ]),
  ...grouped('Sumas y límites', [
    equation(F.summation, 'Sumatoria', 'La letra sigma con sus límites.', 'Sumar una serie de términos.', String.raw`\sum_{i=1}^{n} x_i`),
    equation(F.product, 'Productoria', 'La letra pi con sus límites.', 'Multiplicar una serie de términos.', String.raw`\prod_{i=1}^{n} x_i`),
    equation(F.limit, 'Límite', 'El límite de una función.', 'Expresar a qué valor tiende algo.', String.raw`\lim_{x \to 0} \frac{\sin x}{x}`),
  ]),
  ...grouped('Funciones', [
    equation(F.functionCall, 'Función', 'Un nombre y su argumento entre paréntesis.', 'Nombrar una función.', String.raw`\sigma\left(z\right)`),
    equation(F.logarithm, 'Logaritmo', 'La función logaritmo con su base.', 'Escribir logaritmos en cualquier base.', String.raw`\log_{2}\left(x\right)`),
    equation(F.piecewise, 'Función por partes', 'Una llave con cada caso y su condición.', 'Definir funciones que cambian según el valor.', String.raw`f(x)=\begin{cases} x & x\geq 0 \\ -x & x<0 \end{cases}`),
  ]),
  ...grouped('Matrices y sistemas', [
    equation(F.matrix, 'Matriz', 'Filas y columnas entre corchetes.', 'Escribir matrices y vectores.', String.raw`\begin{bmatrix} 1 & 0 \\ 0 & 1 \end{bmatrix}`),
    equation(F.determinant, 'Determinante', 'Una tabla entre barras verticales.', 'Escribir determinantes.', String.raw`\begin{vmatrix} a & b \\ c & d \end{vmatrix}`),
    equation(F.vector, 'Vector', 'Una letra con una flecha encima.', 'Nombrar magnitudes con dirección.', String.raw`\vec{v}`),
    equation(F.equationSystem, 'Sistema de ecuaciones', 'Varias ecuaciones unidas por una llave.', 'Escribir condiciones que se cumplen a la vez o funciones por partes.', String.raw`\begin{cases} x + y = 5 \\ x - y = 1 \end{cases}`),
  ]),
  ...grouped('Fórmulas', [
    equation(F.quadraticFormula, 'Fórmula cuadrática', 'La solución general de una ecuación de segundo grado.', 'Resolver ecuaciones de segundo grado.', String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`),
    equation(F.sigmoid, 'Sigmoide', 'La función sigmoide.', 'Explicar una neurona o una probabilidad.', String.raw`\sigma(z)=\frac{1}{1+e^{-z}}`),
  ]),
  connector(F.arrow, 'Flecha', 'Una línea con punta.', 'Mostrar dirección u orden entre dos elementos.', 'De A a B'),
  connector(F.plainLine, 'Línea', 'Una línea sin puntas.', 'Unir dos elementos sin indicar dirección.', 'A — B'),
  connector(F.dashedArrow, 'Flecha discontinua', 'Una línea de guiones con punta.', 'Mostrar una dependencia o un camino opcional.', 'usa'),
  connector(F.dashedLine, 'Línea discontinua', 'Una línea de guiones sin puntas.', 'Unir una nota con lo que comenta.', 'Nota — elemento'),
];
