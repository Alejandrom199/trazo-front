/**
 * npm run pruebas                                  qué toca probar (y actualiza REGISTRO.md)
 * npm run pruebas -- automaticas                   corre las de navegador y anota el resultado
 * npm run pruebas -- ver ID                        cómo se prueba un caso
 * npm run pruebas -- aprobar ID [ID…] [--nota "…"] anota que una prueba a mano salió bien
 * npm run pruebas -- falla ID [ID…] --nota "…"     anota que salió mal y por qué
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';
import {
  cambiosDe, clavePrueba, ENCABEZADO_HISTORIAL, esAutomatico, ESTADOS, estadoDe, filaHistorial, huellasDe, motivoDe, revisar, textoRegistro,
} from './registro.mjs';

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));
const CASOS = join(RAIZ, 'pruebas/casos.json');
const REGISTRO = join(RAIZ, 'pruebas/REGISTRO.md');
const HISTORIAL = join(RAIZ, 'pruebas/HISTORIAL.md');

const git = (...argumentos) => execFileSync('git', argumentos, { cwd: RAIZ, encoding: 'utf8' }).trim();
const registro = JSON.parse(readFileSync(CASOS, 'utf8'));

class ErrorDeUso extends Error {}

function ahora() {
  const dos = (numero) => String(numero).padStart(2, '0');
  const fecha = new Date();
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())} ${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

function commitDe(archivos) {
  const sinGuardar = git('status', '--porcelain', '--', ...archivos) !== '';
  return git('rev-parse', '--short', 'HEAD') + (sinGuardar ? '+' : '');
}

function anotar(caso, resultado, nota = '') {
  const fecha = ahora();
  const commit = commitDe(caso.archivos);
  const motivo = motivoDe(RAIZ, caso);
  if (!existsSync(HISTORIAL)) writeFileSync(HISTORIAL, ENCABEZADO_HISTORIAL);
  appendFileSync(HISTORIAL, filaHistorial({ fecha, caso: caso.id, resultado, commit, motivo, nota }));
  caso.ultima = { resultado, fecha, commit, ...(nota && { nota }), huellas: huellasDe(RAIZ, caso) };
}

function guardar() {
  writeFileSync(CASOS, `${JSON.stringify(registro, null, 2)}\n`);
}

function buscar(id) {
  const caso = registro.casos.find((candidato) => candidato.id === id);
  if (!caso) throw new ErrorDeUso(`No existe el caso ${id}.`);
  return caso;
}

/** Muestra qué toca probar. Devuelve si el registro se puede usar. */
function resumen() {
  const problemas = revisar(RAIZ, registro.casos);
  writeFileSync(REGISTRO, textoRegistro(RAIZ, registro));
  for (const estado of ESTADOS) {
    const casos = registro.casos.filter((caso) => estadoDe(RAIZ, caso) === estado);
    console.log(`${estado}: ${casos.length}`);
    if (estado === 'aprobado') continue;
    for (const caso of casos) {
      const detalle = estado === 'por repetir' ? `cambió ${cambiosDe(RAIZ, caso).join(', ')}` : (caso.ultima?.nota ?? '');
      console.log(`  ${caso.id}  ${caso.titulo} (${esAutomatico(caso) ? 'automática' : 'a mano'})${detalle && `: ${detalle}`}`);
    }
  }
  if (problemas.length > 0) console.error(`\nEl registro tiene errores:\n${problemas.map((problema) => `  ${problema}`).join('\n')}`);
  return problemas.length === 0;
}

/** Cada prueba del informe de Playwright con su resultado; los grupos vienen anidados. */
function* resultados(suites) {
  for (const suite of suites) {
    for (const prueba of suite.specs ?? []) {
      const error = prueba.tests.flatMap((intento) => intento.results).find((resultado) => resultado.error)?.error.message ?? '';
      yield { clave: clavePrueba(`e2e/${prueba.file}`, prueba.title), paso: prueba.ok, error: stripVTControlCharacters(error).split('\n')[0] };
    }
    yield* resultados(suite.suites ?? []);
  }
}

function automaticas() {
  const carpeta = mkdtempSync(join(tmpdir(), 'trazo-pruebas-'));
  const informe = join(carpeta, 'informe.json');
  spawnSync(process.execPath, [join(RAIZ, 'node_modules/@playwright/test/cli.js'), 'test', '--workers=3', '--reporter=list,json'], {
    cwd: RAIZ, stdio: 'inherit', env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: informe },
  });
  if (!existsSync(informe)) throw new ErrorDeUso('Las pruebas no llegaron a correr: no se anotó nada.');
  const hallados = [...resultados(JSON.parse(readFileSync(informe, 'utf8')).suites)];
  rmSync(carpeta, { recursive: true });

  for (const { clave, paso, error } of hallados) {
    const caso = registro.casos.find((candidato) => candidato.prueba === clave);
    // Lo aprobado que sigue pasando no se anota otra vez: el historial solo cuenta novedades.
    if (!caso || (paso && estadoDe(RAIZ, caso) === 'aprobado')) continue;
    anotar(caso, paso ? 'aprobado' : 'falla', paso ? '' : error);
  }
  guardar();
  const fallan = hallados.filter(({ paso }) => !paso).length;
  console.log(`\nAutomáticas: ${hallados.length - fallan} de ${hallados.length} pasan.\n`);
  return hallados.length > 0 && fallan === 0;
}

function anotarAMano(resultado, argumentos) {
  const corte = argumentos.indexOf('--nota');
  const ids = corte < 0 ? argumentos : argumentos.slice(0, corte);
  const nota = corte < 0 ? '' : argumentos.slice(corte + 1).join(' ');
  if (ids.length === 0) throw new ErrorDeUso('Falta decir qué caso.');
  if (resultado === 'falla' && !nota) throw new ErrorDeUso('Una falla necesita --nota con lo que pasó.');
  // Primero se revisan todos: no queda la mitad anotada.
  const casos = ids.map(buscar);
  const automatico = casos.find(esAutomatico);
  if (automatico) throw new ErrorDeUso(`${automatico.id} es automático: se anota solo con «npm run pruebas -- automaticas».`);
  for (const caso of casos) anotar(caso, resultado, nota);
  guardar();
}

function ver(id) {
  const caso = buscar(id);
  console.log(`${caso.id}  ${caso.titulo}\nEstado: ${estadoDe(RAIZ, caso)}\nDebe pasar: ${caso.debe}`);
  console.log(esAutomatico(caso) ? `Prueba: ${caso.prueba}` : `Pasos:\n${caso.pasos.map((paso, indice) => `  ${indice + 1}. ${paso}`).join('\n')}`);
  console.log(`Depende de:\n${caso.archivos.map((ruta) => `  ${ruta}`).join('\n')}`);
}

const [orden, ...argumentos] = process.argv.slice(2);
try {
  let bien = true;
  if (orden === 'ver') ver(argumentos[0]);
  else {
    if (orden === 'automaticas') bien = automaticas();
    else if (orden === 'aprobar') anotarAMano('aprobado', argumentos);
    else if (orden === 'falla') anotarAMano('falla', argumentos);
    else if (orden) throw new ErrorDeUso(`No conozco «${orden}». Se puede: automaticas, ver, aprobar o falla.`);
    bien = resumen() && bien;
  }
  process.exitCode = bien ? 0 : 1;
} catch (error) {
  if (!(error instanceof ErrorDeUso)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
