import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cambiosDe, estadoDe, filaHistorial, huellasDe, motivoDe, revisar } from './registro.mjs';

const PROYECTO = fileURLToPath(new URL('../../', import.meta.url));

let raiz;
const escribir = (ruta, texto) => writeFileSync(join(raiz, ruta), texto);
const probado = (caso, resultado = 'aprobado') => ({ ...caso, ultima: { resultado, commit: 'abc1234', huellas: huellasDe(raiz, caso) } });
const barra = { id: 'CEL-02', debe: 'Se ve completa', archivos: ['barra.ts', 'figuras'], pasos: ['Abrirla'] };

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'registro-'));
  mkdirSync(join(raiz, 'figuras'));
  mkdirSync(join(raiz, 'e2e'));
  escribir('barra.ts', 'uno\ndos\n');
  escribir('figuras/caja.ts', 'caja');
  escribir('e2e/uno.spec.ts', "test('abre', async () => {});\n");
});
afterEach(() => rmSync(raiz, { recursive: true }));

describe('estado de un caso', () => {
  it('Dado un caso nunca probado, Entonces está sin probar', () => {
    expect(estadoDe(raiz, barra)).toBe('sin probar');
  });

  it('Dado un caso aprobado sin cambios, Entonces no hay que repetirlo', () => {
    expect(estadoDe(raiz, probado(barra))).toBe('aprobado');
  });

  it('Dado un cambio en uno de sus archivos o carpetas, Entonces hay que repetirlo y dice cuál', () => {
    const caso = probado(barra);
    escribir('figuras/caja.ts', 'otra caja');
    expect(estadoDe(raiz, caso)).toBe('por repetir');
    expect(motivoDe(raiz, caso)).toBe('Cambió: figuras');
  });

  it('Dado un cambio en un archivo ajeno, en una prueba o solo en el fin de línea, Entonces sigue aprobado', () => {
    const caso = probado(barra);
    escribir('ajeno.ts', 'nada que ver');
    escribir('figuras/caja.test.ts', 'prueba');
    escribir('barra.ts', 'uno\r\ndos\r\n');
    expect(estadoDe(raiz, caso)).toBe('aprobado');
  });

  it('Dado un cambio en lo que debe pasar, Entonces hay que repetirlo', () => {
    expect(cambiosDe(raiz, { ...probado(barra), debe: 'Se ve en dos filas' })).toEqual(['lo que debe pasar']);
  });

  it('Dada una falla, Entonces sigue siendo falla aunque cambien sus archivos', () => {
    const caso = probado(barra, 'falla');
    escribir('barra.ts', 'arreglada');
    expect(estadoDe(raiz, caso)).toBe('falla');
  });
});

describe('revisión del registro', () => {
  const abre = { id: 'EDI-01', debe: 'Abre', archivos: ['barra.ts'], prueba: 'e2e/uno.spec.ts > abre' };

  it('Dada una prueba con su caso, Entonces no hay errores', () => {
    expect(revisar(raiz, [abre, barra])).toEqual([]);
  });

  it('Dada una prueba sin caso o un archivo que ya no existe, Entonces avisa', () => {
    expect(revisar(raiz, [{ ...barra, archivos: ['borrado.ts'] }])).toEqual([
      'Prueba sin caso: e2e/uno.spec.ts > abre',
      'CEL-02 depende de un archivo que no existe: borrado.ts',
    ]);
  });

  it('Dado el registro de este proyecto, Entonces está completo', () => {
    const { casos } = JSON.parse(readFileSync(join(PROYECTO, 'pruebas/casos.json'), 'utf8'));
    expect(revisar(PROYECTO, casos)).toEqual([]);
  });
});

it('una nota con barras o saltos de línea no rompe la tabla del historial', () => {
  const texto = filaHistorial({ fecha: 'hoy', caso: 'X-1', resultado: 'falla', commit: 'abc', motivo: 'm', nota: 'a | b\nc' });
  expect(texto).toBe('| hoy | X-1 | falla | abc | m | a \\| b c |\n');
});
