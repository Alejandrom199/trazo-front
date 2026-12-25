/**
 * Reglas del registro de pruebas (pruebas/casos.json). Aquí no se ejecuta ni se escribe
 * nada: solo se lee el proyecto y se decide en qué estado está cada caso.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const ESTADOS = ['falla', 'por repetir', 'sin probar', 'aprobado'];

const resumir = (texto) => createHash('sha256').update(texto).digest('hex').slice(0, 10);
const esPrueba = (nombre) => /\.(test|spec)\.\w+$/.test(nombre);

/** Contenido de un archivo o de una carpeta completa (sin sus pruebas, que no cambian la app). */
export function huellaDe(raiz, ruta) {
  const completa = join(raiz, ruta);
  if (!existsSync(completa)) return null;
  // Windows y Linux guardan distinto el fin de línea: no es un cambio.
  if (!statSync(completa).isDirectory()) return resumir(readFileSync(completa, 'utf8').replace(/\r\n/g, '\n'));
  const hijos = readdirSync(completa).filter((nombre) => !esPrueba(nombre)).sort();
  return resumir(hijos.map((nombre) => `${nombre}:${huellaDe(raiz, `${ruta.replace(/\/$/, '')}/${nombre}`)}`).join('\n'));
}

/** Lo que se guarda al probar un caso: con esto se sabe después si algo cambió. */
export function huellasDe(raiz, caso) {
  return { debe: resumir(caso.debe), archivos: Object.fromEntries(caso.archivos.map((ruta) => [ruta, huellaDe(raiz, ruta)])) };
}

/** Qué cambió desde la última prueba, en palabras; vacío si todo sigue igual. */
export function cambiosDe(raiz, caso) {
  if (!caso.ultima) return [];
  const antes = caso.ultima.huellas;
  const ahora = huellasDe(raiz, caso);
  const archivos = Object.keys(ahora.archivos).filter((ruta) => ahora.archivos[ruta] !== antes.archivos[ruta]);
  return antes.debe === ahora.debe ? archivos : ['lo que debe pasar', ...archivos];
}

/** Una falla sigue siendo falla aunque cambien sus archivos: solo volver a probarla la quita. */
export function estadoDe(raiz, caso) {
  if (!caso.ultima) return 'sin probar';
  if (caso.ultima.resultado === 'falla') return 'falla';
  return cambiosDe(raiz, caso).length > 0 ? 'por repetir' : 'aprobado';
}

export const esAutomatico = (caso) => Boolean(caso.prueba);
export const clavePrueba = (archivo, titulo) => `${archivo} > ${titulo}`;

/** Las pruebas de navegador que hay escritas, con la misma clave que usan los casos. */
export function pruebasEscritas(raiz) {
  return readdirSync(join(raiz, 'e2e'))
    .filter(esPrueba)
    .flatMap((nombre) => {
      const texto = readFileSync(join(raiz, 'e2e', nombre), 'utf8');
      return [...texto.matchAll(/^\s*test\((['"`])(.+?)\1,/gm)].map((hallada) => clavePrueba(`e2e/${nombre}`, hallada[2]));
    });
}

/** Errores del propio registro: con ellos no se podría confiar en lo que dice. */
export function revisar(raiz, casos) {
  const escritas = pruebasEscritas(raiz);
  const enCasos = casos.filter(esAutomatico).map((caso) => caso.prueba);
  const repetidos = (lista) => lista.filter((valor, indice) => lista.indexOf(valor) !== indice);
  return [
    ...repetidos(casos.map((caso) => caso.id)).map((id) => `El caso ${id} está dos veces.`),
    ...repetidos(enCasos).map((prueba) => `Dos casos usan la misma prueba: ${prueba}`),
    ...escritas.filter((prueba) => !enCasos.includes(prueba)).map((prueba) => `Prueba sin caso: ${prueba}`),
    ...enCasos.filter((prueba) => !escritas.includes(prueba)).map((prueba) => `Caso con una prueba que no existe: ${prueba}`),
    ...casos.flatMap((caso) => [
      ...(caso.archivos.length === 0 ? [`${caso.id} no dice de qué archivos depende.`] : []),
      ...caso.archivos.filter((ruta) => !existsSync(join(raiz, ruta))).map((ruta) => `${caso.id} depende de un archivo que no existe: ${ruta}`),
      ...(esAutomatico(caso) === Boolean(caso.pasos) ? [`${caso.id} debe tener «prueba» o «pasos», solo uno.`] : []),
    ]),
  ];
}

/** Por qué se probó: lo que hace que el historial se pueda seguir. */
export function motivoDe(raiz, caso) {
  const estado = estadoDe(raiz, caso);
  if (estado === 'sin probar') return 'Primera prueba';
  if (estado === 'falla') return `Fallaba desde ${caso.ultima.commit}`;
  if (estado === 'por repetir') return `Cambió: ${cambiosDe(raiz, caso).join(', ')}`;
  return 'Se repitió sin cambios';
}

const celda = (texto) => String(texto).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const fila = (celdas) => `| ${celdas.map(celda).join(' | ')} |`;

export const ENCABEZADO_HISTORIAL = `# Historial de pruebas

Cada fila es una prueba hecha. Solo se agregan filas al final: no se corrigen ni se borran.
Un \`+\` después del commit indica que había cambios sin guardar en un commit.

| Fecha | Caso | Resultado | Commit | Por qué se probó | Nota |
|---|---|---|---|---|---|
`;

export const filaHistorial = ({ fecha, caso, resultado, commit, motivo, nota = '' }) => `${fila([fecha, caso, resultado, commit, motivo, nota])}\n`;

/** El registro para leer: qué toca ahora y todos los casos por área. */
export function textoRegistro(raiz, { areas, casos }) {
  const conEstado = casos.map((caso) => ({ ...caso, estado: estadoDe(raiz, caso) }));
  const pendientes = conEstado.filter((caso) => caso.estado !== 'aprobado');
  const detalle = (caso) => (caso.estado === 'por repetir' ? `Cambió: ${cambiosDe(raiz, caso).join(', ')}` : (caso.ultima?.nota ?? caso.pendiente ?? ''));
  return [
    '# Registro de pruebas',
    '',
    'Este archivo se genera con `npm run pruebas`. No se edita a mano: los casos están en `casos.json`.',
    '',
    '| Estado | Casos |',
    '|---|---|',
    ...ESTADOS.map((estado) => fila([estado, conEstado.filter((caso) => caso.estado === estado).length])),
    fila(['**Total**', casos.length]),
    '',
    '## Qué toca probar',
    '',
    ...(pendientes.length === 0
      ? ['Nada: todos los casos están aprobados y sus archivos no han cambiado.']
      : ['| Caso | Qué es | Estado | Detalle |', '|---|---|---|---|', ...pendientes.map((caso) => fila([caso.id, caso.titulo, caso.estado, detalle(caso)]))]),
    '',
    ...Object.entries(areas).flatMap(([prefijo, nombre]) => [
      `## ${nombre}`,
      '',
      '| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |',
      '|---|---|---|---|---|---|',
      ...conEstado
        .filter((caso) => caso.id.startsWith(`${prefijo}-`))
        .map((caso) => fila([caso.id, caso.titulo, caso.debe, esAutomatico(caso) ? 'Automática' : 'A mano', caso.estado, caso.ultima ? `${caso.ultima.fecha} en \`${caso.ultima.commit}\`` : 'Nunca'])),
      '',
    ]),
  ].join('\n');
}
