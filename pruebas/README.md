# Control de pruebas

Aquí queda qué se ha probado en Trazo Diagram, cuándo, en qué commit y con qué resultado. Sirve para no repetir a mano lo que ya funciona y para saber qué toca probar después de un cambio.

| Archivo | Para qué sirve |
|---|---|
| [REGISTRO.md](REGISTRO.md) | Qué toca probar y todos los casos con su estado. Se genera solo. |
| [HISTORIAL.md](HISTORIAL.md) | La auditoría: una fila por cada prueba hecha. Solo se agrega. |
| [casos.json](casos.json) | Los casos. Es lo único que se edita a mano. |

## Comandos

```powershell
npm run pruebas
```

Dice qué toca probar y actualiza el registro.

```powershell
npm run pruebas -- automaticas
```

Corre todas las pruebas de navegador y anota el resultado.

```powershell
npm run pruebas -- ver CEL-03
```

Muestra los pasos de un caso.

```powershell
npm run pruebas -- aprobar CEL-03 --nota "Probado a 390 px"
```

Anota que una prueba a mano salió bien. Con `falla` en lugar de `aprobar` se anota que salió mal, y la nota es obligatoria.

## Estados

| Estado | Qué significa | Qué se hace |
|---|---|---|
| aprobado | Pasó, y sus archivos no han cambiado desde entonces | Nada |
| por repetir | Pasó, pero cambió alguno de sus archivos o lo que debe pasar | Probar solo ese caso |
| falla | La última vez salió mal | Corregirlo y volver a probarlo |
| sin probar | Nunca se ha probado | Probarlo cuando se pueda |

El estado sale de comparar el contenido de los archivos con el que tenían al probarlos. Por eso no depende de los commits, que pueden desaparecer al unir un pull request. El commit se anota como referencia.

## Reglas

1. **Las automáticas se corren siempre todas.** Tardan medio minuto y encuentran lo que un cambio rompe en otra parte. Lo que no se repite es la revisión a mano.
2. **Algo nuevo es un caso nuevo.** Si se agrega a una función que ya tiene caso, lleva su número con un punto: `CEL-02.1`. Se prueba solo eso.
3. **Si cambia lo que debe hacer**, se edita `debe` en su caso. Pasa solo a «por repetir», y al aprobarlo se anota el motivo con `--nota`.
4. **Cada prueba de `e2e/` tiene su caso.** Si falta, `npm test` falla.
5. **`archivos` lleva solo los propios de esa función**, no los que usa toda la app. Si se pone de más, el caso sale «por repetir» sin necesidad. Si falta uno, un cambio puede pasar sin aviso.
6. **Solo se anota lo que se probó de verdad.** Lo que no se pudo probar se queda «sin probar».

## Cómo se escribe un caso

```json
{
  "id": "HER-03",
  "titulo": "Capas",
  "debe": "El panel muestra las figuras en su orden.",
  "pasos": ["Abrir un ejemplo y pulsar «Capas»."],
  "archivos": ["src/ui/layers", "src/core/model/layers.ts"]
}
```

Un caso automático lleva `prueba` en lugar de `pasos`, con el archivo y el título: `"e2e/phone.spec.ts > el encabezado no se encima…"`. `archivos` admite carpetas completas. `ultima` la escribe el comando.
