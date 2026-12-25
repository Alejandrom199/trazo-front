# Registro de pruebas

Este archivo se genera con `npm run pruebas`. No se edita a mano: los casos están en `casos.json`.

| Estado | Casos |
|---|---|
| falla | 6 |
| por repetir | 5 |
| sin probar | 28 |
| aprobado | 23 |
| **Total** | 62 |

## Qué toca probar

| Caso | Qué es | Estado | Detalle |
|---|---|---|---|
| EDI-01 | Crear un diagrama | sin probar |  |
| EDI-02 | Inspector | sin probar |  |
| EDI-03 | Hoja de atajos | sin probar |  |
| EDI-04 | Menú del lienzo | sin probar |  |
| EDI-05 | Bienvenida y lienzo rápido | sin probar |  |
| EDI-06 | Diagrama libre | sin probar |  |
| EDI-07 | Herramientas generales | sin probar |  |
| EDI-08 | Colores a mano | sin probar |  |
| TXT-01 | Texto con formato | sin probar |  |
| TXT-02 | Ecuación sobre una forma | sin probar |  |
| TXT-03 | Ecuación desde las propiedades | sin probar |  |
| TXT-04 | Espaciado entre letras | sin probar |  |
| FLE-01 | Texto de una flecha | sin probar |  |
| FLE-02 | Punta suelta | sin probar |  |
| FLE-03 | Punto de conexión | sin probar |  |
| FLE-04 | Punta suelta con cuadrícula | sin probar |  |
| FLE-05 | Ecuación en una flecha | sin probar |  |
| FLE-06 | Dividir una flecha | sin probar |  |
| TIP-01 | Clases | falla | Dos ejemplos («Facturación con impuestos y descuentos» y «Reservas en capas») tenían una nota sin anclar |
| TIP-04 | Objetos | por repetir | Cambió: src/diagrams/shared/simpleModule.tsx |
| TIP-06 | Estructura compuesta | por repetir | Cambió: src/diagrams/shared/simpleModule.tsx |
| TIP-07 | Perfiles | falla | El nombre del perfil se encimaba con las figuras |
| TIP-12 | Comunicación | por repetir | Cambió: src/diagrams/shared/simpleModule.tsx |
| TIP-13 | Descripción general de la interacción | por repetir | Cambió: src/diagrams/shared/simpleModule.tsx |
| TIP-14 | Tiempos | falla | Los seis ejemplos salían con avisos |
| TIP-15.1 | Entidad-relación a PNG y SVG | sin probar | No se llegó a probar en la auditoría |
| HER-05.1 | Ajustes de la cuadrícula | sin probar | En la auditoría solo se abrió el menú |
| ARC-01 | Exportar e importar JSON | sin probar |  |
| ARC-03 | Abrir en PlantUML | sin probar | Solo se comprobó que el archivo se genera |
| ARC-04 | Abrir en Mermaid | sin probar | Solo se comprobó que el archivo se genera |
| PRY-01 | Direcciones de las pantallas | sin probar |  |
| CEL-01 | Encabezado | falla | El nombre y «Guardar» se encimaban con los botones |
| CEL-02 | Barra de formato | falla | La barra era más ancha que la pantalla |
| CEL-03 | Agregar una figura tocando | por repetir | Cambió: src/ui/layout/AppShell.tsx |
| CEL-04 | En un teléfono real | sin probar | Solo se ha probado en un navegador que simula un teléfono |
| SIN-01 | Todas las pantallas sin internet | falla | Quedaban en blanco las pantallas no visitadas antes, y las ecuaciones salían como código |
| SIN-02 | Aviso con «Reintentar» | sin probar |  |
| NAV-01 | Firefox | sin probar | Solo se ha probado en Edge |
| NAV-02 | Safari | sin probar | Solo se ha probado en Edge |

## Editor

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| EDI-01 | Crear un diagrama | Se crea un diagrama y se le agrega una figura desde el menú del lienzo. | Automática | sin probar | Nunca |
| EDI-02 | Inspector | El inspector muestra sus pestañas ordenadas por alcance. | Automática | sin probar | Nunca |
| EDI-03 | Hoja de atajos | Se abre con ? y se cierra con Escape. | Automática | sin probar | Nunca |
| EDI-04 | Menú del lienzo | Cada miniatura se queda en su sitio. | Automática | sin probar | Nunca |
| EDI-05 | Bienvenida y lienzo rápido | Deja ir directo al lienzo, que no se guarda hasta que se pide. | Automática | sin probar | Nunca |
| EDI-06 | Diagrama libre | Junta formas, ecuaciones y piezas de otros diagramas. | Automática | sin probar | Nunca |
| EDI-07 | Herramientas generales | En un diagrama con notación salen aparte y no cuentan como parte del modelo. | Automática | sin probar | Nunca |
| EDI-08 | Colores a mano | Relleno y borde admiten un color hex o rgba. | Automática | sin probar | Nunca |

## Texto y ecuaciones

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| TXT-01 | Texto con formato | Admite formato, saltos de línea con Enter y ecuaciones intercaladas. | Automática | sin probar | Nunca |
| TXT-02 | Ecuación sobre una forma | Al soltarla queda como una sola pieza con la forma. | Automática | sin probar | Nunca |
| TXT-03 | Ecuación desde las propiedades | Se agrega a una forma, se alinea y se le da color. | Automática | sin probar | Nunca |
| TXT-04 | Espaciado entre letras | Se ajusta en vivo y se deshace en un solo paso. | Automática | sin probar | Nunca |

## Flechas

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| FLE-01 | Texto de una flecha | El doble clic en una flecha escribe su texto. | Automática | sin probar | Nunca |
| FLE-02 | Punta suelta | Una flecha puede quedar con la punta suelta y unirse después a otra forma. | Automática | sin probar | Nunca |
| FLE-03 | Punto de conexión | La flecha queda en el punto elegido, se invierte y muestra la forma de su tipo. | Automática | sin probar | Nunca |
| FLE-04 | Punta suelta con cuadrícula | Queda donde se deja y se alinea con el centro de la forma. | Automática | sin probar | Nunca |
| FLE-05 | Ecuación en una flecha | El texto de una flecha puede ser una ecuación. | Automática | sin probar | Nunca |
| FLE-06 | Dividir una flecha | El doble clic la divide en dos tramos, cada uno con lo suyo, y se vuelven a unir. | Automática | sin probar | Nunca |

## Tipos de diagrama

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| TIP-01 | Clases | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | falla | 2026-12-24 en `255c9f9` |
| TIP-02 | Componentes | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-03 | Despliegue | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-04 | Objetos | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | por repetir | 2026-12-24 en `255c9f9` |
| TIP-05 | Paquetes | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-06 | Estructura compuesta | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | por repetir | 2026-12-24 en `255c9f9` |
| TIP-07 | Perfiles | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | falla | 2026-12-24 en `255c9f9` |
| TIP-08 | Casos de uso | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-09 | Actividades | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-10 | Máquina de estados | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-11 | Secuencia | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-12 | Comunicación | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | por repetir | 2026-12-24 en `255c9f9` |
| TIP-13 | Descripción general de la interacción | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | por repetir | 2026-12-24 en `255c9f9` |
| TIP-14 | Tiempos | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | falla | 2026-12-24 en `255c9f9` |
| TIP-15 | Entidad-relación | Un ejemplo se abre sin avisos, se narra, se exporta a PlantUML, Mermaid y JSON, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| TIP-15.1 | Entidad-relación a PNG y SVG | El ejemplo se exporta a PNG y a SVG y la imagen se ve completa. | A mano | sin probar | Nunca |
| TIP-16 | Libre | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-24 en `255c9f9` |

## Probar un diagrama

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| PRO-01 | Recorrido paso a paso | En actividades avanza hasta «Recorrido terminado» y en estados empieza. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRO-02 | Escenarios y casos de prueba | Encuentra los caminos posibles de un diagrama de actividades. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRO-03 | Problemas y «Arreglar» | Detecta un problema y «Arreglar» lo corrige. | A mano | aprobado | 2026-12-24 en `255c9f9` |

## Herramientas del lienzo

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| HER-01 | Buscar con Ctrl+K | Abre el buscador y encuentra acciones. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-02 | Ordenar y deshacer | Ordenar mueve las figuras y deshacer las deja igual que antes. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-03 | Capas | El panel muestra las figuras en su orden. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-04 | Enfocar la selección | Con una figura seleccionada, lo que no tiene que ver se atenúa. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-05 | Menú de la cuadrícula | El menú se abre y muestra sus opciones. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-05.1 | Ajustes de la cuadrícula | Cambiar el tamaño y el ajuste de la cuadrícula se nota en el lienzo. | A mano | sin probar | Nunca |

## Guardar, abrir y exportar

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| ARC-01 | Exportar e importar JSON | Un diagrama exportado a JSON se importa igual. | Automática | sin probar | Nunca |
| ARC-02 | Versiones | Se guarda una versión, se compara y se restaura. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| ARC-03 | Abrir en PlantUML | Los archivos .puml se abren y se dibujan en PlantUML. | A mano | sin probar | Nunca |
| ARC-04 | Abrir en Mermaid | Los archivos .mmd se abren y se dibujan en Mermaid. | A mano | sin probar | Nunca |

## Proyecto

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| PRY-01 | Direcciones de las pantallas | Cada pantalla del proyecto tiene dirección y «Atrás» la cierra. | Automática | sin probar | Nunca |
| PRY-02 | Mapa del proyecto | Abre el proyecto de ejemplo y el mapa muestra sus 8 diagramas. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRY-03 | Requisitos y matriz | Se ven los requisitos y su matriz. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRY-04 | Documento ERS | Se genera completo, y con las imágenes de los 8 diagramas si se piden. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRY-05 | Exportar e importar el proyecto | El archivo .trazo-project se importa en otro navegador con todo. | A mano | aprobado | 2026-12-24 en `255c9f9` |

## Aprender

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| APR-01 | Guías de los 16 tipos | Cada guía abre y trae sus secciones. | A mano | aprobado | 2026-12-24 en `255c9f9` |

## Celular

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| CEL-01 | Encabezado | Nada se encima ni se sale en ningún ancho, con lienzo rápido o con proyecto. | Automática | falla | 2026-12-24 en `255c9f9` |
| CEL-02 | Barra de formato | Se ve completa, no tapa la figura, no abre el inspector, y el doble toque edita el texto. | Automática | falla | 2026-12-24 en `255c9f9` |
| CEL-03 | Agregar una figura tocando | Se agrega con el dedo y la página no se desborda de ancho. | A mano | por repetir | 2026-12-24 en `255c9f9` |
| CEL-04 | En un teléfono real | Se puede dibujar, escribir y guardar en un Android y en un iPhone. | A mano | sin probar | Nunca |

## Sin conexión

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| SIN-01 | Todas las pantallas sin internet | Tras la primera visita se abren todas y se dibujan ecuaciones. | Automática | falla | 2026-12-24 en `255c9f9` |
| SIN-02 | Aviso con «Reintentar» | Si una pantalla no carga, avisa, deja reintentar y no se pierde el lienzo. | Automática | sin probar | Nunca |

## Otros navegadores

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| NAV-01 | Firefox | Se puede crear, escribir, conectar, guardar y exportar a PNG en Firefox. | A mano | sin probar | Nunca |
| NAV-02 | Safari | Se puede crear, escribir, conectar, guardar y exportar a PNG en Safari. | A mano | sin probar | Nunca |
