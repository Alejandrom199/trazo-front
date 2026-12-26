import { describe, expect, it } from 'vitest';
import { evaluateExpression, parseExpression, typeOfExpression, variableKey, type VariableType, type VariableValues } from './expression';

const types = new Map<string, VariableType>([['intentos', 'number'], ['maximo', 'number'], ['rol', 'text'], ['activo', 'boolean'], ['vacia', 'number']]);
const values: VariableValues = { intentos: 2, maximo: 3, rol: 'admin', activo: true, vacia: null };

/** Lee, revisa y calcula; devuelve el valor o el mensaje de error. */
function run(source: string) {
  const parsed = parseExpression(source);
  if (!parsed.ok) return parsed.error;
  const type = typeOfExpression(parsed.value, types);
  if (!type.ok) return type.error;
  const result = evaluateExpression(parsed.value, values);
  return result.ok ? result.value : result.error;
}

describe('expresiones', () => {
  it.each([
    ['1 + 2 * 3', 7],
    ['(1 + 2) * 3', 9],
    ['10 - 4 - 3', 3],
    ['-intentos + 5', 3],
    ['7 % 4', 3],
    ['0.1 + 0.2', 0.3],
    ['"a" + "b"', 'ab'],
    ['intentos < 3', true],
    ['intentos ≥ máximo', false],
    ['Intentos == 2', true],
    ['rol = "admin" y no (intentos > 5)', true],
    ['no activo', false],
    ['activo = no', false],
    ['activo != no', true],
    ['no activo o intentos = 2', true],
    ['activo or vacia > 1', true],
  ])('%s → %s', (source, expected) => {
    expect(run(source)).toBe(expected);
  });

  it.each([
    ['', 'Está vacía.'],
    ['intentos +', 'Falta un valor al final.'],
    ['intentos 3', 'Sobra «3» o falta un operador antes.'],
    ['(intentos', 'Falta cerrar un paréntesis.'],
    ['1 < intentos < 3', 'Compara de dos en dos: «a < b y b < c».'],
    ['"abierto', 'Falta cerrar las comillas.'],
    ['intentos; 3', 'No se entiende «;».'],
    ['intentos + rol', '«+» no se puede usar entre un número y un texto.'],
    ['no intentos', '«no» necesita un sí/no y recibe un número.'],
    ['vacia + 1', '«vacia» todavía no tiene valor.'],
    ['1 / 0', 'No se puede dividir entre cero.'],
    ['constructor', '«constructor» no está entre las variables del diagrama. Si es un texto, ponlo entre comillas.'],
  ])('«%s» explica su error', (source, error) => {
    expect(run(source)).toBe(error);
  });

  it('Dada una expresión enorme o muy anidada, Entonces se rechaza sin agotar la pila', () => {
    expect(run('1+'.repeat(400))).toMatch(/demasiado larga/);
    expect(run('('.repeat(200))).toMatch(/demasiados niveles/);
  });

  it('Mayúsculas y tildes no distinguen una variable de otra', () => {
    expect(variableKey('Máximo')).toBe(variableKey('maximo'));
  });
});
