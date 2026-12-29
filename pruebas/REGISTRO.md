# Registro de pruebas

Este archivo se genera con `npm run pruebas`. No se edita a mano: los casos están en `casos.json`.

| Estado | Casos |
|---|---|
| falla | 0 |
| por repetir | 9 |
| sin probar | 3 |
| aprobado | 152 |
| **Total** | 164 |

## Qué toca probar

| Caso | Qué es | Estado | Detalle |
|---|---|---|---|
| TIP-16 | Libre | por repetir | Cambió: src/diagrams/free |
| TIP-16.2 | Ejemplo «Control PID de un motor» | por repetir | Cambió: src/diagrams/free/nodes |
| TIP-16.3 | Ejemplo «Red neuronal» | por repetir | Cambió: src/diagrams/free/nodes |
| HER-03 | Capas | por repetir | Cambió: src/ui/layers |
| HER-08.2 | Dibujar con el dedo o un lápiz óptico | sin probar |  |
| ARC-03 | Abrir en PlantUML | por repetir | Cambió: src/diagrams/shared/textExport.ts |
| ARC-04 | Abrir en Mermaid | por repetir | Cambió: src/diagrams/shared/textExport.ts |
| CEL-03 | Agregar una figura tocando | por repetir | Cambió: src/ui/layout/AppShell.tsx |
| CEL-04 | En un teléfono real | sin probar | Solo se ha probado en un navegador que simula un teléfono |
| NAV-01 | Firefox | por repetir | Cambió: src/canvas/DiagramCanvas.tsx, src/canvas/exportImage.ts |
| NAV-02 | Safari | sin probar | Solo se ha probado en Edge |
| NAV-02.1 | Motor de Safari (WebKit) | por repetir | Cambió: src/canvas/DiagramCanvas.tsx |

## Editor

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| EDI-01 | Crear un diagrama | Se crea un diagrama y se le agrega una figura desde el menú del lienzo. | Automática | aprobado | 2026-12-26 11:06 en `6146eb9+` |
| EDI-02 | Inspector | El inspector muestra sus pestañas ordenadas por alcance. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| EDI-03 | Hoja de atajos | Se abre con ? y se cierra con Escape. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| EDI-04 | Menú del lienzo | Cada miniatura se queda en su sitio. | Automática | aprobado | 2026-12-25 16:28 en `62f3655+` |
| EDI-05 | Bienvenida y lienzo rápido | Deja ir directo al lienzo, que no se guarda hasta que se pide. | Automática | aprobado | 2026-12-26 12:25 en `7083c93+` |
| EDI-06 | Diagrama libre | Junta formas, ecuaciones y piezas de otros diagramas. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| EDI-07 | Herramientas generales | En un diagrama con notación salen aparte y no cuentan como parte del modelo. | Automática | aprobado | 2026-12-26 21:51 en `353bc3e+` |
| EDI-08 | Colores a mano | Relleno y borde admiten un color hex o rgba. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |

## Texto y ecuaciones

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| TXT-01 | Texto con formato | Admite formato, saltos de línea con Enter y ecuaciones intercaladas. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TXT-02 | Ecuación sobre una forma | Al soltarla queda como una sola pieza con la forma. | Automática | aprobado | 2026-12-26 11:24 en `7083c93+` |
| TXT-03 | Ecuación desde las propiedades | Se agrega a una forma, se alinea y se le da color. | Automática | aprobado | 2026-12-24 20:37 en `a525c12` |
| TXT-04 | Espaciado entre letras | Se ajusta en vivo y se deshace en un solo paso. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |

## Flechas

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| FLE-01 | Texto de una flecha | El doble clic en una flecha escribe su texto. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| FLE-02 | Punta suelta | Una flecha puede quedar con la punta suelta y unirse después a otra forma. | Automática | aprobado | 2026-12-24 20:58 en `f028319+` |
| FLE-03 | Punto de conexión | La flecha queda en el punto elegido, se invierte y muestra la forma de su tipo. | Automática | aprobado | 2026-12-26 21:51 en `353bc3e+` |
| FLE-04 | Punta suelta con cuadrícula | Queda donde se deja y se alinea con el centro de la forma. | Automática | aprobado | 2026-12-24 20:58 en `f028319+` |
| FLE-05 | Ecuación en una flecha | El texto de una flecha puede ser una ecuación. | Automática | aprobado | 2026-12-26 11:24 en `7083c93+` |
| FLE-06 | Dividir una flecha | El doble clic la divide en dos tramos, cada uno con lo suyo, y se vuelven a unir. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| FLE-07 | Flechas sobre un área resaltada | El área queda detrás: las flechas que pasan por ella se ven y se pueden tocar. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| FLE-08 | Bloquear una flecha | Con candado no se mueven su texto ni su recorrido y no se borra, pero se puede escribir. Al quitarlo vuelve a moverse. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| FLE-08.1 | Flecha de un grupo bloqueado | Al bloquear un grupo, el texto de la flecha que une sus figuras no se puede mover. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| FLE-08.2 | Ocultar los candados en Vista | Desde «Vista» se pueden ocultar los iconos de candado de figuras y flechas sin desbloquearlas, y la preferencia se recuerda. | Automática | aprobado | 2026-12-29 16:49 en `16aa6ae+` |

## Tipos de diagrama

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| TIP-01 | Clases | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-01.1 | Clases desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-01.2 | Clases paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-02 | Componentes | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-02.1 | Componentes desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-02.2 | Componentes paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-03 | Despliegue | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-03.1 | Despliegue desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-03.2 | Servicios de AWS desde cero | En un despliegue en blanco se agregan dos servicios de AWS, se unen arrastrando y sale el flujo en la nube, con su punta de flecha en la imagen. | Automática | aprobado | 2026-12-26 20:50 en `e69b4ff+` |
| TIP-03.3 | Ejemplo «Migrar a AWS (AS IS / TO BE)» | Al pasar a TO BE se marca lo nuevo, lo que cambia y lo que se retira. Lo retirado se ve atenuado y no se selecciona. «Marcar diferencias» lo quita y no hay avisos. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| TIP-03.4 | Cómo se hace: paso a paso | Un ejemplo de despliegue se abre sin nada más que el diagrama. Al encender la tira se arma por pasos con «Anterior» y «Siguiente»: lo que falta no se ve, ni sus textos, y la pieza que se explica se señala y dice qué va antes y después. Al apagarla queda como estaba, sin nada que deshacer. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| TIP-03.5 | Cómo se hace: reproducir y exportar | Los pasos se reproducen solos, y «Siguiente» los detiene. Exportar la imagen en medio de un paso saca el diagrama entero. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-03.6 | Agregar piezas en su sitio | En un despliegue guardado antes de esta función y vacío, cada pieza se agrega desde los pasos en su sitio: la subred dentro de la VPC (la primera pública, la segunda privada) y el balanceador ya unido. En Propiedades, «Qué va antes y después» está plegado y agrega la siguiente pieza unida, en un solo paso de deshacer. También sale en «Qué es». | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-03.7 | Agregar una figura a medio camino | Si en medio de un paso se agrega desde la lista de artefactos una figura de un paso posterior, la tira salta a ese paso y la figura no queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-03.8 | Guardar los pasos como cuadros | Desde el panel «Cuadros», los pasos de «Cómo se hace» se guardan como cuadros propios, y el primero es el diagrama entero. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-03.9 | Despliegue paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-04 | Objetos | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-04.1 | Objetos desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-04.2 | Objetos paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-05 | Paquetes | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-05.1 | Paquetes desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-05.2 | Paquetes paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-06 | Estructura compuesta | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-06.1 | Estructura compuesta desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-06.2 | Estructura compuesta paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-07 | Perfiles | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-07.1 | Perfiles desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-07.2 | Perfiles paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-08 | Casos de uso | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:41 en `b46fd22+` |
| TIP-08.1 | Casos de uso desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-08.2 | Casos de uso paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-09 | Actividades | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-09.1 | Actividades desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-09.2 | Actividades paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-10 | Máquina de estados | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-10.1 | Máquina de estados desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-10.2 | Máquina de estados paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-11 | Secuencia | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-11.1 | Secuencia desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-11.2 | Secuencia paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-12 | Comunicación | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-12.1 | Comunicación desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-12.2 | Comunicación paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-13 | Descripción general de la interacción | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-13.1 | Descripción general de la interacción desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-13.2 | Descripción general de la interacción paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-14 | Tiempos | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-14.1 | Tiempos desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-14.2 | Tiempos paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-15 | Entidad-relación | Un ejemplo se abre sin avisos, se narra, se exporta a PlantUML, Mermaid y JSON, y sigue ahí al recargar. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-15.1 | Entidad-relación a PNG y SVG | El ejemplo se exporta a PNG y a SVG y la imagen se ve completa. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-15.2 | Entidad-relación desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-15.3 | Entidad-relación paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-16 | Libre | Un ejemplo se abre sin avisos, se lee bien, se narra, se exporta a PlantUML, Mermaid, JSON, PNG y SVG, y sigue ahí al recargar. | A mano | por repetir | 2026-12-26 22:42 en `b46fd22+` |
| TIP-16.1 | Libre desde cero | En un diagrama en blanco se agregan dos figuras, se unen arrastrando, sale la conexión de su notación y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-16.2 | Ejemplo «Control PID de un motor» | Se abre sin avisos y se lee completo en tema claro y oscuro: lazo con sus flechas, ecuaciones, matrices y curva de respuesta. | A mano | por repetir | 2026-12-26 21:56 en `353bc3e+` |
| TIP-16.3 | Ejemplo «Red neuronal» | Se abre sin avisos y se lee completo en tema claro y oscuro: las capas con todas sus uniones, la neurona con sus números, la curva de activación y el ciclo de aprendizaje. | A mano | por repetir | 2026-12-26 21:56 en `353bc3e+` |
| TIP-16.4 | Libre paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| TIP-16.5 | Forma Ventana | La ventana separa barra de título y pantalla: conserva los tres controles circulares, trae un título editable, mantiene el contenido debajo de la barra incluso alineado arriba a la izquierda, y permite colores y textos distintos para cada zona. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TIP-16.6 | Tabulaciones y canal A (opacidad RGBA) | Los textos conservan tabulaciones con Tab y Shift+Tab (tanto en el lienzo como en el inspector), y los selectores de color incluyen el deslizador A (opacidad) que convierte incluso muestras de la paleta a rgba(…). | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TIP-16.7 | Gráficas de funciones, parciales y gradiente | Las figuras «Gráfica de funciones» y «Campo y gradiente» evalúan expresiones sin ejecutar código, actualizan curvas con sliders, calculan tangente, integral y raíces en 1D, y en 2D muestran curvas de nivel, mapa de calor, derivadas parciales, gradiente ∇f, trayectoria de descenso y clasificación Hessiana. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TIP-16.8 | Redimensionar ajustado a la cuadrícula | Con la cuadrícula visible (por ejemplo a 100 px), al escalar una figura desde sus bordes cada borde se ajusta exactamente a las líneas de la cuadrícula manteniendo quieto el lado opuesto. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TIP-17 | Red neuronal | Sus ejemplos se abren sin avisos y se leen completos, se narran, se exportan a PlantUML, Mermaid, JSON, PNG y SVG, y siguen ahí al recargar. Su guía está en Aprender. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-17.1 | Red neuronal desde cero | En un diagrama en blanco se agregan dos capas, se unen arrastrando, sale el flujo de datos y la imagen trae sus puntas de flecha. | Automática | aprobado | 2026-12-29 16:41 en `16aa6ae+` |
| TIP-17.2 | Formas calculadas en vivo | Al unir o configurar una capa cambia la forma que muestra y sus parámetros, y avisa si deja de encajar. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| TIP-17.3 | Capas en el lienzo libre | Desde «Otros diagramas» se agregan capas y neuronas de la red al lienzo libre, y se ven con su símbolo y su configuración. La tabla y la tarjeta «Paso a paso» dicen que se llenan en un diagrama de red neuronal. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| TIP-17.4 | Neurona por neurona | Con neuronas unidas a mano, cada una suma lo que le llega y su sesgo, y entrega un valor entre 0 y 1 (sigmoide) o 0 y 1 (escalón). La tabla de ejemplos se llena sola y resalta la fila de los valores puestos. | Automática | aprobado | 2026-12-26 20:50 en `e69b4ff+` |
| TIP-17.5 | Error, paso a paso y cuadros de la red | En una red en blanco, unir la salida con el error muestra la culpa de cada neurona. «Cuadros» ofrece «La cuenta de la red, paso a paso», que arma un cuadro por paso con su tarjeta; si falta un valor, dice cuál en vez de ofrecerlo. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| TIP-17.6 | Red neuronal paso a paso | En un lienzo en blanco, «Ver cómo se hace» agrega una pieza de cada paso, del primero al último, cada una en su sitio y unida a la suya, y ninguna queda oculta. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |

## Probar un diagrama

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| PRO-01 | Recorrido paso a paso | En actividades avanza hasta «Recorrido terminado» y en estados empieza. | A mano | aprobado | 2026-12-26 13:10 en `86b1fea+` |
| PRO-01.1 | Variables en el recorrido | En «Inicio de sesión con 3 intentos», salir por «no» suma un intento, el panel muestra los valores y cuál cambió, «Atrás» los devuelve, las decisiones siguen por la salida que se cumple y al tercer fallo la cuenta se bloquea. «Escenarios» encuentra sus 2 caminos: el que bloquea y, en la otra vuelta, el que abre la sesión. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| PRO-01.2 | Crear una variable y decir cuándo cambia | Con el botón «Variables» se crea una con su tipo y su valor inicial, y un nombre inválido se explica. «Cuándo cambia» se elige de una lista de lo que hay en el diagrama, sin tocar la figura; un valor imposible se avisa. La figura lleva un botón que abre la variable y en la imagen exportada se lee el cambio completo. Renombrarla cambia sus usos, borrar la figura deja un aviso y todo sigue ahí al recargar. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| PRO-01.3 | Variables solo donde hay recorrido con ellas | En un lienzo libre no aparece el botón «Variables». | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| PRO-01.4 | Recorrido de una red neuronal | Entrenar muestra la ida, la vuelta por las mismas capas y la corrección de los pesos; usarla solo muestra la ida. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| PRO-01.5 | Una variable desplegada, en el panel y en el lienzo | Al desplegar una variable, el lienzo señala lo que la cambia y lo que decide con ella. Durante el recorrido dice cuánto vale y por qué valores pasó, y desde «Dónde decide» se llega a los casos de su decisión. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| PRO-01.6 | Enlazar una decisión a una variable | Al enlazarla desde la variable, la decisión queda seleccionada y sus dos caminos se arman solos: «sí» y «no», o una comparación y «cualquier otro caso». Cada caso se cambia desde una lista y se ve en su flecha. Con «Ninguna, elijo yo» vuelve a preguntar. | Automática | aprobado | 2026-12-26 11:59 en `7083c93+` |
| PRO-01.7 | Diagramas anteriores con variables | Un diagrama guardado cuando cada acción asignaba sus variables se abre convertido: el cambio aparece en la variable, junto a su acción, y el recorrido da los mismos valores. | Automática | aprobado | 2026-12-26 11:50 en `7083c93+` |
| PRO-01.8 | Variables en un diagrama de antes | Un diagrama creado antes de que existieran las variables tiene el botón «Variables» y todo lo demás igual que uno nuevo: se crea una, se enlaza su decisión (lo que decían las flechas pasa a ser el valor) y el recorrido sigue solo. | Automática | aprobado | 2026-12-26 21:51 en `353bc3e+` |
| PRO-01.9 | Otra vuelta con los valores que quedaron | Al terminar el recorrido de «Pedido en línea», «Otra vuelta» repite el proceso con el stock que quedó y dice en qué vuelta va. El stock baja de 2 a 0 y la tercera vuelta se va sola al aviso de falta de stock. «Atrás» deshace la vuelta y «Reiniciar» vuelve al valor inicial. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| PRO-01.10 | Quitar la variable y volver a tenerla | Al quitar «disponible» de «Pedir un préstamo», la decisión pasa a responderse a mano y no se ofrece «Otra vuelta»; en cuanto se le agrega una variable, sí. Solo la primera vuelta se puede guardar como caso de prueba. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| PRO-01.11 | Las variables mandan en la decisión | En una decisión que resuelven las variables solo se puede seguir por la salida que se cumple. Las demás se ven, apagadas y con «No se cumple». En «Pedido en línea» con stock 0 no se puede tomar [stock > 0], y el stock nunca baja de 0. | Automática | aprobado | 2026-12-26 13:12 en `86b1fea+` |
| PRO-01.12 | Todos los ejemplos empiezan con variables | Cada ejemplo de Actividades, también los del proyecto de ejemplo, trae variables; sus decisiones se responden solas, sin avisos en rojo, y entre la primera vuelta y las siguientes se recorren todas sus flechas. Al quitar una variable, su decisión pasa a «elijo yo». | A mano | aprobado | 2026-12-26 13:26 en `86b1fea+` |
| PRO-02 | Escenarios y casos de prueba | Encuentra los caminos posibles de un diagrama de actividades. | A mano | aprobado | 2026-12-26 13:26 en `86b1fea+` |
| PRO-02.1 | Caminos que aparecen al dar otra vuelta | En «Pedido en línea», Escenarios lista aparte el camino «sin stock» y dice que aparece en la vuelta 3, cuando stock vale 0. «Recorrer» lo abre en esa vuelta. No se puede guardar como caso de prueba, y las ramas cubiertas siguen contando solo la primera vuelta. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| PRO-03 | Problemas y «Arreglar» | Detecta un problema y «Arreglar» lo corrige. | A mano | aprobado | 2026-12-24 en `255c9f9` |

## Herramientas del lienzo

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| HER-01 | Buscar con Ctrl+K | Abre el buscador y encuentra acciones. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| HER-02 | Ordenar y deshacer | Ordenar mueve las figuras y deshacer las deja igual que antes. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-03 | Capas | El panel muestra las figuras en su orden. | A mano | por repetir | 2026-12-25 14:08 en `e810f26+` |
| HER-04 | Enfocar la selección | Con una figura seleccionada, lo que no tiene que ver se atenúa. | A mano | aprobado | 2026-12-29 16:53 en `16aa6ae+` |
| HER-05 | Menú de la cuadrícula | El menú se abre y muestra sus opciones. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| HER-05.1 | Ajustes de la cuadrícula | Cambiar el tamaño y el ajuste de la cuadrícula se nota en el lienzo. | A mano | aprobado | 2026-12-25 16:34 en `62f3655` |
| HER-06 | Agrupar figuras | Un grupo lleva nombre y un código aleatorio, se mueve entero, un segundo clic toma una sola figura y se puede deshacer. | Automática | aprobado | 2026-12-26 20:50 en `e69b4ff+` |
| HER-06.1 | Seleccionar, duplicar y buscar grupos | Un recuadro no parte un grupo, la copia tiene otro código, no sale en la imagen y Ctrl+K lo encuentra por su código. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| HER-06.2 | Agrupar en el celular | Con el lazo se eligen varias figuras y en Propiedades se agrupan y se les pone nombre. | A mano | aprobado | 2026-12-26 02:00 en `e49b895` |
| HER-07 | Barra de formato en los bordes | Al escribir en una figura cerca de un borde del lienzo o de la paleta, la barra de formato se ve entera. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| HER-08 | Dibujar a mano alzada | Con la pluma (P) o el marcador se dibuja sobre el lienzo. Cada trazo se toma por su tinta, se mueve, se deshace y sale en la imagen; lo que rodea se sigue pudiendo elegir. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| HER-08.1 | Pluma desde la paleta y en el celular | Elegir «Trazo a mano» en la paleta toma la pluma, y a 360 px se ven enteras la punta, los colores y los grosores. | Automática | aprobado | 2026-12-26 13:43 en `86b1fea+` |
| HER-08.2 | Dibujar con el dedo o un lápiz óptico | En un teléfono o tableta real, el trazo sigue al dedo o al lápiz sin mover la página, y un segundo dedo no lo estropea. | A mano | sin probar | Nunca |
| HER-08.3 | Borrador de trazos | El borrador (E, o en las opciones de la pluma) quita enteros los trazos de pluma y marcador por los que pasa, y las figuras se quedan. Una pasada se deshace de una vez. «Borrar todos los trazos» los quita todos. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| HER-08.4 | El primer trazo no se mueve | En un lienzo vacío, lo primero que se dibuja se queda donde se dibujó: la vista no salta para centrarlo. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| HER-09 | Ancho de los paneles | El borde del proyecto y el del inspector se arrastran con el cursor de ajustar ventana. El lienzo cede ese espacio, el ancho se recuerda al recargar y el doble clic lo devuelve al inicial. | Automática | aprobado | 2026-12-26 12:16 en `7083c93+` |
| HER-09.1 | Límites del ancho de los paneles | Un panel no se puede cerrar ni tapar el lienzo al arrastrarlo, se ajusta también con las flechas del teclado, y en pantallas chicas no hay borde que arrastrar. | Automática | aprobado | 2026-12-26 12:16 en `7083c93+` |
| HER-10 | Cuadros: AS IS / TO BE | Un diagrama guardado antes de que existieran los cuadros se convierte en AS IS y TO BE. Lo que se cambia en TO BE no toca a AS IS y se marca. Sigue ahí al recargar, y pasar de cuadro no cuenta como un cambio que deshacer. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| HER-10.1 | Panel de cuadros | Los cuadros se nombran, se anotan, se agregan y se quitan. Lo seleccionado se lleva a todos de una vez, y deshacer devuelve un cuadro quitado. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| HER-10.2 | Reproducir los cuadros | En el ejemplo del XOR, reproducir avanza solo hasta el último cuadro y ahí para; desde el último vuelve a empezar, y elegir un cuadro lo detiene. Cada cuadro muestra solo lo calculado hasta ese paso, y el punto avanza en la ida y regresa en la vuelta. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| HER-10.3 | Elegir el cuadro limpio | Un diagrama con cuadros se abre en su cuadro limpio, con la tira apagada y sin marcas. Cualquier cuadro se puede elegir como limpio, y es el que se ve al apagar la tira y al recargar. Con la tira encendida, «Cómo se hace» muestra los pasos del cuadro que se ve. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |

## Guardar, abrir y exportar

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| ARC-01 | Exportar e importar JSON | Un diagrama exportado a JSON se importa igual. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| ARC-02 | Versiones | Se guarda una versión, se compara y se restaura. | A mano | aprobado | 2026-12-26 20:52 en `e69b4ff+` |
| ARC-03 | Abrir en PlantUML | Los archivos .puml se abren y se dibujan en PlantUML. | A mano | por repetir | 2026-12-25 16:34 en `62f3655+` |
| ARC-04 | Abrir en Mermaid | Los archivos .mmd se abren y se dibujan en Mermaid. | A mano | por repetir | 2026-12-25 16:34 en `62f3655+` |
| ARC-05 | Puntas de flecha en la imagen | Las imágenes PNG y SVG muestran las mismas puntas de flecha que el lienzo, también las huecas. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| ARC-06 | Fondo del SVG | El fondo de un SVG cubre toda la imagen, esté donde esté el diagrama en el lienzo. | Automática | aprobado | 2026-12-26 21:51 en `353bc3e+` |
| ARC-07 | Primera imagen de la sesión | Un PNG exportado apenas se abre la app sale igual que los siguientes, sin palabras partidas. | A mano | aprobado | 2026-12-26 21:56 en `353bc3e+` |

## Proyecto

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| PRY-01 | Direcciones de las pantallas | Cada pantalla del proyecto tiene dirección y «Atrás» la cierra. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| PRY-02 | Mapa del proyecto | Abre el proyecto de ejemplo y el mapa muestra sus 8 diagramas. | A mano | aprobado | 2026-12-26 13:26 en `86b1fea+` |
| PRY-03 | Requisitos y matriz | Se ven los requisitos y su matriz. | A mano | aprobado | 2026-12-24 en `255c9f9` |
| PRY-04 | Documento ERS | Se genera completo, y con las imágenes de los 8 diagramas si se piden. | A mano | aprobado | 2026-12-26 21:56 en `353bc3e+` |
| PRY-05 | Exportar e importar el proyecto | El archivo .trazo-project se importa en otro navegador con todo. | A mano | aprobado | 2026-12-26 20:52 en `e69b4ff+` |
| PRY-05.1 | Importar un proyecto desde Proyectos | El archivo .trazo-project se importa en otro navegador con todos sus diagramas. Si el archivo no sirve, dice por qué. | Automática | aprobado | 2026-12-26 22:08 en `353bc3e` |
| PRY-06 | Quitar un diagrama del proyecto | Pide confirmación y dice qué vínculos se pierden. El diagrama sigue en «Tus diagramas». | Automática | aprobado | 2026-12-25 13:37 en `e810f26+` |
| PRY-07 | Navegar diagramas con Anterior / Siguiente | Cuando se trabaja en un proyecto, una barra compacta sobre el lienzo muestra «Carpeta / Tema» y la posición actual incluso con el navegador lateral cerrado, y permite avanzar o retroceder entre diagramas con un clic. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| PRY-06.1 | Quitar un diagrama en el celular | El botón se ve sin pasar el ratón. | Automática | aprobado | 2026-12-25 13:37 en `e810f26+` |

## Aprender

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| APR-01 | Guías de los 17 tipos | Cada guía abre y trae sus secciones. | A mano | aprobado | 2026-12-26 22:42 en `b46fd22+` |
| APR-01.1 | Cómo dibujarlo | La guía de cada tipo cuenta cómo se dibuja un ejemplo, del primer paso al último, con «Anterior» y «Siguiente». | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| APR-01.2 | Reproducir cómo se dibuja | Lo de los pasos siguientes no se ve, «Anterior» vuelve atrás y «Reproducir» llega solo al último paso y ahí para. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| APR-01.3 | De la guía al editor | Donde hay varios caminos se elige cuál. Los botones abren en el editor el ejemplo, o un lienzo en blanco, con los pasos encendidos. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |
| APR-01.4 | Cómo dibujarlo en el celular | En 390 px la sección cabe a lo ancho, sin desplazarse de lado. | Automática | aprobado | 2026-12-26 22:36 en `b46fd22+` |

## Celular

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| CEL-01 | Encabezado | Nada se encima ni se sale en ningún ancho, con lienzo rápido o con proyecto. | Automática | aprobado | 2026-12-26 12:25 en `7083c93+` |
| CEL-02 | Barra de formato | Se ve completa, no tapa la figura, no abre el inspector, y el doble toque edita el texto. | Automática | aprobado | 2026-12-29 13:14 en `7f93067` |
| CEL-03 | Agregar una figura tocando | Se agrega con el dedo y la página no se desborda de ancho. | A mano | por repetir | 2026-12-26 21:56 en `353bc3e+` |
| CEL-03.1 | Menú de figuras en el celular | Se ve entero entre 320 y 430 px, sin tapar la barra de abajo, y tiene un botón para volver a las categorías. | Automática | aprobado | 2026-12-26 21:51 en `353bc3e+` |
| CEL-03.2 | Variables en el celular | A 390 px se ve la lista de variables y, en el recorrido, sus valores y las opciones de la decisión, sin desbordar. | A mano | aprobado | 2026-12-26 13:10 en `86b1fea+` |
| CEL-03.3 | Panel de variables en el celular | A 360 px el panel cabe entero y, al abrirlo desde el inspector, este se aparta. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| CEL-03.4 | Cuadros en el celular | A 360 px, la tira y el panel de cuadros se ven enteros, el panel no tapa la tira y la tira no tapa el menú de figuras. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| CEL-03.5 | Cómo se hace en el celular | En 360 px la tira de pasos cabe entera, con sus botones de reproducir, anterior, siguiente y apagar, y deja a la vista el diagrama. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| CEL-04 | En un teléfono real | Se puede dibujar, escribir y guardar en un Android y en un iPhone. | A mano | sin probar | Nunca |

## Sin conexión

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| SIN-01 | Todas las pantallas sin internet | Tras la primera visita se abren todas y se dibujan ecuaciones. | Automática | aprobado | 2026-12-25 14:11 en `e810f26+` |
| SIN-02 | Aviso con «Reintentar» | Si una pantalla no carga, avisa, deja reintentar y no se pierde el lienzo. | Automática | aprobado | 2026-12-29 16:23 en `7474e80+` |
| SIN-03 | Internet lento | La app se dibuja sin esperar a que llegue la fuente. | Automática | aprobado | 2026-12-25 16:28 en `62f3655+` |

## Otros navegadores

| Caso | Qué es | Debe pasar | Cómo se prueba | Estado | Última prueba |
|---|---|---|---|---|---|
| NAV-01 | Firefox | Se puede crear, escribir, conectar, guardar y exportar a PNG en Firefox. | A mano | por repetir | 2026-12-26 20:52 en `e69b4ff+` |
| NAV-02 | Safari | Se puede crear, escribir, conectar, guardar y exportar a PNG en Safari. | A mano | sin probar | Nunca |
| NAV-02.1 | Motor de Safari (WebKit) | Se puede crear, escribir, conectar, guardar y exportar a PNG en WebKit, el motor de Safari. | A mano | por repetir | 2026-12-26 22:42 en `b46fd22+` |
