# Trazo Diagram

## Pruebas

El control de pruebas está en `pruebas/` y sus reglas en `pruebas/README.md`. En cada cambio de la app:

1. Al terminar el código, corre `npm run pruebas` para ver qué casos quedaron «por repetir».
2. Si agregaste algo, crea su caso en `pruebas/casos.json`. Si es parte de una función que ya tiene caso, usa su número con un punto (`CEL-02.1`) y prueba solo eso.
3. Corre `npm test` y `npm run pruebas -- automaticas` (siempre todas).
4. Prueba a mano solo los casos «por repetir», «falla» o nuevos que toque tu cambio. No repitas los «aprobado».
5. Anota cada resultado con `npm run pruebas -- aprobar ID` o `falla ID --nota "…"`. Nunca anotes algo que no probaste, ni edites `HISTORIAL.md`, `REGISTRO.md` o `ultima` a mano.
6. Incluye `pruebas/` en el commit y di en tu respuesta qué se probó, qué no hizo falta repetir y qué queda sin probar.

Si una prueba a mano se va a repetir seguido, conviértela en automática en `e2e/`.
