<h1 align="center">Trazo Diagram</h1>

<p align="center">
  <img src="docs/calcomanias/portada.svg" alt="El icono de Trazo entre figuras unidas con flechas" width="560" />
</p>

Trazo es un editor de diagramas que corre en el navegador. Sirve para hacer UML, modelos entidad-relación, redes neuronales y dibujos libres con formas, texto y ecuaciones. No pide cuenta y no tiene servidor: lo que dibujas se queda en tu equipo.

Puedes usarlo en **[trazo-diagram.netlify.app](https://trazo-diagram.netlify.app/)**.

Hecho por [Saúl Maldonado](https://github.com/Alejandrom199).

![Una pantalla comentada con globos, notas y una fórmula](docs/capturas/pantalla-comentada.png)

## Cómo correrlo

Hace falta Node 22.

```bash
git clone https://github.com/Alejandrom199/trazo-front.git
cd trazo-front
npm install
npm run dev
```

Después abre la dirección que sale en la terminal, casi siempre `http://localhost:5173`.

Los demás comandos:

| Comando | Para qué |
| --- | --- |
| `npm run build` | Revisa los tipos y compila en `dist/` |
| `npm run preview` | Abre lo que se compiló |
| `npm run typecheck` | Revisa solo los tipos |
| `npm test` | Pruebas unitarias |
| `npm run test:e2e` | Pruebas en el navegador |
| `npm run pruebas` | Qué está probado, qué falla y qué falta |

## Qué se puede hacer

### <img src="docs/calcomanias/dibujar.svg" alt="" width="44" align="absmiddle" /> Entrar y dibujar

Al abrir la app puedes ir directo al lienzo o crear un proyecto. El lienzo directo no se guarda hasta que le das a Guardar, así que sirve para rayar algo rápido y olvidarse.

![Pantalla de bienvenida](docs/capturas/bienvenida.png)

```mermaid
flowchart LR
    A([Abrir Trazo]) --> B{¿Qué quieres crear?}
    B -->|Ir directo al lienzo| C[Lienzo rápido, sin guardar]
    B -->|Un proyecto| D[Varios diagramas y requisitos]
    B -->|Un tipo o un ejemplo| E[Un diagrama suelto]
    C -->|Guardar| E
    E -->|Agregar al proyecto| D
```

### <img src="docs/calcomanias/reglas.svg" alt="" width="44" align="absmiddle" /> Diagramas que conocen sus reglas

En un diagrama de clases, de secuencia o de actividades, el editor solo deja unir lo que tiene sentido unir y te marca los errores mientras dibujas. También puede contarte el diagrama con palabras y, en actividades, máquina de estados y red neuronal, recorrerlo paso a paso.

Debajo de las piezas de cada diagrama hay una sección de herramientas generales, que son las mismas en todos: formas, texto, ecuaciones, anotaciones y flechas. Puedes usarlas para comentar encima sin que afecten la validación.

![Diagrama de clases con las herramientas generales abiertas](docs/capturas/clases-con-generales.png)

Estos son los tipos que hay:

- Diagrama libre
- UML de estructura: clases, componentes, despliegue, objetos, paquetes, estructura compuesta y perfiles
- UML de comportamiento: casos de uso, actividades, máquina de estados, secuencia, comunicación, descripción general de la interacción y tiempos
- Entidad-relación (MER)
- Red neuronal (deep learning)

![Galería de tipos de diagrama](docs/capturas/galeria.png)

### <img src="docs/calcomanias/app/variables.svg" alt="" width="44" align="absmiddle" /> Variables en las actividades

Una variable es un dato del diagrama, como `intentos` o `stock`: tiene nombre, tipo (número, texto o sí / no) y un valor inicial. Se crean con el botón «Variables», arriba a la derecha del lienzo, sin tocar ninguna figura. Ahí mismo dices cuándo cambia cada una y qué le pasa, y luego la asignas a una decisión para que elija el camino sola.

![Inicio de sesión con 3 intentos: el panel de variables y las figuras que las cambian](docs/capturas/variables.png)

Durante el recorrido se ve el valor de cada variable. Al terminar, «Otra vuelta» repite el proceso con los valores que quedaron, por ejemplo para ver qué pasa cuando el stock llega a cero.

### <img src="docs/calcomanias/red-neuronal.svg" alt="" width="44" align="absmiddle" /> Redes neuronales

Se arma la red capa por capa: densas, convoluciones, LSTM, atención, atajos y demás. Trazo calcula la forma del dato que sale de cada capa y cuántos parámetros aprende, y avisa si dos capas no encajan.

El recorrido sigue el dato de la entrada a la salida. Si la red tiene pérdida, también se puede entrenar: se ve el error, el camino de vuelta y la corrección de los pesos. Muestra formas y parámetros, no valores: no entrena de verdad.

![Recorrido del entrenamiento de una red que clasifica imágenes](docs/capturas/red-neuronal-recorrido.png)

Las redes pequeñas también se pueden dibujar neurona por neurona. Ahí sí hay valores: cada neurona suma lo que le llega por sus pesos, agrega su sesgo y pasa el resultado por la sigmoide. Al unir la salida con el error aparece la vuelta (backpropagation): la culpa de cada neurona, la pendiente de cada peso y su valor nuevo. La tarjeta «Paso a paso» muestra cada ecuación con sus números, y desde «Cuadros» la red arma sola un cuadro por paso. El ejemplo del XOR lo cuenta completo:

![El XOR en el paso 3.3: la culpa de la neurona A, con su ecuación, de dónde sale y sus números](docs/capturas/cuadros-xor.png)

Trae nueve ejemplos, de un XOR a un bloque de Transformer.

### <img src="docs/calcomanias/cuadros.svg" alt="" width="44" align="absmiddle" /> Cuadros: el antes y el después, o una animación

Con el botón «Cuadros», cualquier diagrama puede tener varios momentos, también los que ya tenías hechos. Sirven para dos cosas:

- **AS IS / TO BE**: cómo está hoy y cómo quedará. Se marca lo nuevo, lo que cambia y lo que se retira.
- **Animar**: al reproducirlos, las figuras se mueven solas de un cuadro al siguiente, y una flecha puede llevar un punto en movimiento.

El diagrama de despliegue tiene piezas de AWS (VPC, subredes, Lambda, S3, RDS y otras), y uno de sus ejemplos compara una tienda en servidores propios con la misma tienda en la nube:

![Migración a AWS: lo nuevo en verde, lo que cambia en ámbar y lo que se retira en rojo](docs/capturas/cuadros-as-is-to-be.png)

El diagrama se abre siempre en su cuadro limpio, sin nada más en pantalla; tú eliges cuál es. Un botón al pie del lienzo enciende la tira para reproducirlos o pasar al anterior y al siguiente.

### <img src="docs/calcomanias/pasos.svg" alt="" width="44" align="absmiddle" /> Cómo se hace

En todos los tipos de diagrama, el botón «Ver cómo se hace» lo arma paso a paso: qué se dibuja primero, dónde va cada pieza, qué suele ir antes y después, y por qué. Sirve igual en uno en blanco, donde cada pieza se agrega desde ahí en su sitio y, si corresponde, ya unida, y en los que ya tenías. Donde hay más de una forma de empezar se elige el camino: AWS o servidores propios en despliegue, por capas o neurona por neurona en las redes.

![Una API en AWS en el paso 4: qué pieza elegir, dónde va y qué suele ir antes y después](docs/capturas/como-se-hace.png)

### <img src="docs/calcomanias/libre.svg" alt="" width="44" align="absmiddle" /> Diagrama libre

Aquí no hay reglas. Tiene figuras geométricas, símbolos de diagrama de flujo, globos, notas adhesivas, cotas, llaves y señales, y además puedes traer piezas de los otros diagramas.

![Diagrama de flujo de un pedido](docs/capturas/diagrama-de-flujo.png)

Entre los ejemplos hay uno de ingeniería, el control PID de un motor, que junta figuras, ecuaciones, matrices y una gráfica:

![Control PID de un motor de corriente continua](docs/capturas/control-pid.png)

Y otro de inteligencia artificial, una red neuronal con sus capas, una neurona calculada con números y el ciclo con el que aprende:

![Red neuronal con dos capas ocultas](docs/capturas/red-neuronal.png)

### <img src="docs/calcomanias/ecuaciones.svg" alt="" width="44" align="absmiddle" /> Texto, ecuaciones y colores

El texto admite negrita, cursiva, subrayado, tachado y alineación. También puedes meter una ecuación en medio de una frase; hay un editor con los símbolos, así que no hace falta saber LaTeX.

Enter baja de línea. Para terminar de escribir, haz clic fuera o pulsa Ctrl + Enter.

Los colores se eligen de la paleta o se escriben a mano, por ejemplo `#7c3aed` o `rgba(124, 58, 237, 0.12)`.

![Texto con formato y una ecuación](docs/capturas/texto-con-formato.png)

### <img src="docs/calcomanias/proyectos.svg" alt="" width="44" align="absmiddle" /> Proyectos

Un proyecto junta los diagramas de un mismo sistema y los relaciona entre sí. Tiene un mapa para ver cómo se conectan y una lista de requisitos que dice cuáles ya están cubiertos por el modelo. De ahí sale el documento ERS.

Un proyecto se exporta en un solo archivo `.trazo-project` y se importa en otro navegador desde «Proyectos». Si un diagrama ya no va en el proyecto, quítalo desde la barra lateral: sigue guardado en «Tus diagramas».

Si quieres ver uno ya armado, abre el proyecto de ejemplo, «Biblioteca Digital».

![Mapa del proyecto de ejemplo](docs/capturas/mapa-del-proyecto.png)

![Requisitos del proyecto de ejemplo](docs/capturas/requisitos.png)

### <img src="docs/calcomanias/aprender.svg" alt="" width="44" align="absmiddle" /> Aprender

Cada tipo de diagrama tiene una guía que explica para qué sirve, cuándo usarlo, cómo se lee y qué errores son comunes.

![Guía del diagrama de actividades](docs/capturas/aprender.png)

En «Cómo dibujarlo», cada guía arma un ejemplo paso a paso y explica por qué cada pieza va en su sitio. El botón «Dibujar el mío con estos pasos» abre un diagrama en blanco con los mismos pasos al lado.

![Cómo dibujar un diagrama de casos de uso, en el paso 4](docs/capturas/como-dibujarlo.png)

### Otras cosas

Guarda versiones de un diagrama y las compara. Exporta a PNG, SVG, PlantUML, Mermaid y JSON. Se puede instalar como aplicación y abre sin internet. El ancho de los paneles laterales se ajusta arrastrando su borde. Y tiene tema oscuro:

![Diagrama de secuencia en tema oscuro](docs/capturas/secuencia-oscuro.png)

## Herramientas de la app

<table>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/artefactos.svg" alt="" width="84" /><br />
      <b>Artefactos</b><br />
      La paleta con las piezas de cada diagrama y las generales. Se arrastran o se buscan por nombre.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/seleccion.svg" alt="" width="84" /><br />
      <b>Selección</b><br />
      Puntero, mano y un lazo para encerrar varias figuras. Con la pluma y el marcador se dibuja a mano alzada sobre el diagrama, y el borrador quita esos trazos sin tocar las figuras. Luego se alinean, copian o bloquean juntas. Las flechas también llevan candado, y entonces su texto no se mueve. También se agrupan con un nombre, y cada grupo tiene un código corto para encontrarlo.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/capas.svg" alt="" width="84" /><br />
      <b>Capas</b><br />
      Qué figura va delante y cuál detrás. Se cambia arrastrando la lista.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/ordenar.svg" alt="" width="84" /><br />
      <b>Ordenar</b><br />
      Acomoda el diagrama solo, siguiendo las flechas.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/cuadricula.svg" alt="" width="84" /><br />
      <b>Cuadrícula</b><br />
      Las figuras se ajustan a la malla. El tamaño de la celda se puede cambiar.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/vista.svg" alt="" width="84" /><br />
      <b>Vista</b><br />
      Atenúa lo que no está conectado con lo que seleccionaste y simplifica el dibujo al alejarte.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/buscar.svg" alt="" width="84" /><br />
      <b>Buscar</b><br />
      Con Ctrl + K encuentras diagramas, elementos, acciones y guías.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/problemas.svg" alt="" width="84" /><br />
      <b>Problemas</b><br />
      Lista los errores del diagrama mientras dibujas. Algunos se corrigen con un botón.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/recorrido.svg" alt="" width="84" /><br />
      <b>Recorrido</b><br />
      Ejecuta el diagrama paso a paso y eliges qué pasa en cada decisión. En actividades, máquina de estados y red neuronal.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/escenarios.svg" alt="" width="84" /><br />
      <b>Escenarios</b><br />
      Saca los caminos posibles del proceso y los guarda como casos de prueba.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/narracion.svg" alt="" width="84" /><br />
      <b>Narración</b><br />
      Cuenta el diagrama en texto. Al tocar una línea se resalta su parte en el lienzo.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/vinculos.svg" alt="" width="84" /><br />
      <b>Vínculos</b><br />
      Une elementos de distintos diagramas y los conecta con los requisitos que cumplen.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/versiones.svg" alt="" width="84" /><br />
      <b>Versiones</b><br />
      Guarda copias del diagrama, muestra qué cambió y permite volver a una anterior.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/fichas.svg" alt="" width="84" /><br />
      <b>Fichas y ERS</b><br />
      Fichas de casos de uso y de requisitos, y el documento ERS armado con ellas.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/exportar.svg" alt="" width="84" /><br />
      <b>Exportar</b><br />
      Como imagen (PNG o SVG), como texto (PlantUML o Mermaid) o en JSON para volver a abrirlo.
    </td>
  </tr>
  <tr>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/variables.svg" alt="" width="84" /><br />
      <b>Variables</b><br />
      Datos que cambian durante el recorrido y deciden qué camino se toma. En actividades.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/cuadros.svg" alt="" width="84" /><br />
      <b>Cuadros</b><br />
      Varios momentos del mismo diagrama, para comparar el antes y el después o para animarlo.
    </td>
    <td align="center" valign="top" width="33%">
      <img src="docs/calcomanias/app/pasos.svg" alt="" width="84" /><br />
      <b>Cómo se hace</b><br />
      El orden para dibujar cada tipo de diagrama y dónde va cada pieza. También sirve en uno en blanco.
    </td>
  </tr>
</table>

## Atajos

Con la tecla `?` sale la lista completa. Los que más se usan:

| Atajo | Qué hace |
| --- | --- |
| Clic derecho | Buscar una pieza y agregarla ahí |
| Doble clic | Escribir en una figura o en una flecha |
| Ctrl + K | Buscar en el proyecto y en las acciones |
| Ctrl + D | Duplicar |
| Ctrl + G | Agrupar lo seleccionado |
| Ctrl + Shift + G | Desagrupar |
| Ctrl + Z | Deshacer |
| V | Puntero |
| H | Mano |
| L | Lazo |
| P | Pluma y marcador |
| E | Borrador de trazos |
| A | Mostrar u ocultar los artefactos |

## <img src="docs/calcomanias/guardado.svg" alt="" width="52" align="absmiddle" /> Ojo con el guardado

Los diagramas se guardan solos, pero en el navegador. Si borras los datos del navegador, se pierden. Para tener una copia o pasarlos a otro equipo, expórtalos desde el menú Archivo.

## <img src="docs/calcomanias/herramientas.svg" alt="" width="52" align="absmiddle" /> Con qué está hecha

| Herramienta | Para qué la uso |
| --- | --- |
| [React 18](https://react.dev) | Toda la interfaz |
| [TypeScript 7](https://www.typescriptlang.org) | El lenguaje de todo el proyecto |
| [Vite 8](https://vite.dev) | Servidor de desarrollo y compilación |
| [React Flow 12](https://reactflow.dev) | El lienzo: mover, conectar y hacer zoom |
| [Zustand 5](https://zustand.docs.pmnd.rs) | El estado de la app |
| [Tailwind CSS 4](https://tailwindcss.com) | Los estilos y el tema claro y oscuro |
| [KaTeX](https://katex.org) | Mostrar las ecuaciones |
| [MathLive](https://mathlive.io) | Escribir las ecuaciones |
| [html-to-image](https://github.com/bubkoo/html-to-image) | Exportar a PNG y SVG |
| [Font Awesome](https://fontawesome.com) | Los iconos |
| [Vitest](https://vitest.dev) | Pruebas unitarias |
| [Playwright](https://playwright.dev) | Pruebas en el navegador |

## Por dentro

```mermaid
flowchart TB
    ui["ui: paneles, diálogos y pantallas"]
    canvas["canvas: el lienzo"]
    diagrams["diagrams: una carpeta por tipo de diagrama"]
    registry["core/registry: lo que debe tener cada tipo"]
    store["core/store: diagrama abierto y deshacer"]
    persistence["core/persistence: guardado y versiones"]
    model["core/model: la lógica, sin React"]
    browser[("IndexedDB")]

    ui --> canvas
    ui --> store
    canvas --> registry
    canvas --> store
    diagrams --> registry
    registry --> model
    store --> model
    persistence --> store
    persistence --> browser
```

Cada tipo de diagrama es un módulo que declara sus piezas, qué se puede conectar con qué, sus reglas y sus ejemplos. El editor no sabe de clases ni de secuencias, solo usa lo que el módulo le da. Esto es lo que pasa al unir dos figuras:

```mermaid
sequenceDiagram
    actor Usuario
    participant Lienzo
    participant Modulo as Módulo del diagrama
    participant Store
    participant Guardado

    Usuario->>Lienzo: une dos figuras
    Lienzo->>Modulo: ¿se pueden conectar?
    Modulo-->>Lienzo: sí, con este tipo de flecha
    Lienzo->>Store: agrega la flecha
    Store-->>Lienzo: diagrama actualizado
    Store-->>Guardado: hubo un cambio
```

Para agregar un tipo nuevo:

1. Pon su clave en `DiagramType` (`src/core/model/diagram.ts`) y su ficha en `src/core/model/umlTaxonomy.ts`.
2. Crea su carpeta en `src/diagrams/`. La de `activity` sirve de guía.
3. Escribe sus pasos en `howTo.ts`, dentro de esa carpeta. De ahí salen «Cómo se hace» y «Cómo dibujarlo»; las pruebas revisan que ningún tipo se quede sin ellos.
4. Agrégalo a la lista `NOTATIONS` de `src/diagrams/index.ts`.

## Pruebas

Las unitarias usan Vitest y las de navegador, Playwright con Edge. Si prefieres Chrome, pon `PW_CHANNEL=chrome`. Si alguna de navegador se cae por tiempo, baja los procesos:

```bash
npm run test:e2e -- --workers=3
```

En la carpeta `pruebas/` está la lista de todo lo que se prueba, también lo que se revisa a mano, con su último resultado y la fecha. Cuando cambia un archivo, los casos que dependen de él quedan por repetir. El [registro](pruebas/REGISTRO.md) muestra cómo va cada uno y en [pruebas/README.md](pruebas/README.md) se explica cómo se usa.

## <img src="docs/calcomanias/publicar.svg" alt="" width="52" align="absmiddle" /> Publicarlo

`npm run build` genera un sitio estático en `dist/` que se puede subir a cualquier hosting. La app está publicada en Netlify, en [trazo-diagram.netlify.app](https://trazo-diagram.netlify.app/), con la configuración de `netlify.toml`.
