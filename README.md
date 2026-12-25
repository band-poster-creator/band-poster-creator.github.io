# Band Poster Creator

Web que monta el póster de un concierto a partir de una foto por integrante, los logos de la banda y de la sala y los datos.

https://band-poster-creator.github.io

## En tu ordenador

```sh
npm install
npm run dev
```

Abre la dirección que aparece en la terminal. La primera foto tarda más: se descarga el modelo de recorte, así que hace falta internet.

- Las fotos se procesan y se guardan en el navegador. No se suben a ningún sitio.
- El logo de la banda ocupa el sitio del título. Si es solo un símbolo, marca "Poner también el nombre".
- «Enlace para el QR» (por ejemplo, la web de entradas) pone un código QR en el hueco del logo de la sala; si también hay logo, va encima. Las pruebas leen el QR de lo descargado con un lector de verdad.
- «Nuevo concierto», junto al título, vacía fecha, hora, sala, localización, «Algo más», el QR y el logo de la sala, y deja la banda y las fotos. Se puede deshacer.
- Las salas ya usadas se sugieren al escribir en «Sala» y, al elegir una, se pone su dirección (si la localización está vacía). Se guardan en el navegador, las 15 últimas.
- «Ver en grande», al final de la fila de variaciones, abre el póster a pantalla completa para revisarlo; al tocarlo se amplía al doble.
- En el póster, arrastra a cualquiera para moverlo; con dos dedos, se agranda y se gira. Los retoques son de esa variación.
- Al seleccionar a alguien en un grupo, «Delante» y «Detrás» lo ponen por encima o por debajo de los demás. En los mosaicos, donde cada cual va en su casilla, se ofrece «Cambiar de sitio» con otra persona.
- «Dar la vuelta» pone a la persona seleccionada en espejo, para que mire hacia el grupo (tecla M en el ordenador).
- El botón de flechas de cada fila de «Integrantes» cambia la foto de esa persona; se queda en su sitio, con su tamaño y sus retoques. En el ordenador también vale soltar la imagen encima de la fila.
- En el ordenador, con alguien elegido en el póster, la rueda del ratón encima de esa persona la agranda o la achica; con Mayús, la gira.
- «Retocar», junto a «Quitar fondo», abre un pincel para arreglar el recorte a mano: borrar lo que sobra (la batería entera, un micro) o recuperar lo que falta (el mástil de una guitarra). Se amplía con dos dedos o con la rueda del ratón, y cada trazo se puede deshacer.
- Tocar la foto de alguien en la lista lo selecciona en el póster, también si ha quedado tapado por los demás.
- Deshacer: tras quitar a alguien o cambiarlo de sitio sale un botón «Deshacer». Ctrl+Z y Ctrl+Mayús+Z deshacen y rehacen también los retoques del póster.
- Estilos: grunge, pop, punk, psicodelia, synthwave, minimal y metal, cada uno con sus paletas.
- En el ordenador, las fotos se pueden arrastrar o pegar con Ctrl+V, y un logo se puede soltar en su casilla.
- Además del PNG, descarga el A3 en PDF para la imprenta (con 3 mm de sangrado y la línea de corte marcada) o los tres formatos a la vez.
- «Copiar texto para redes», en el mismo menú, copia un texto listo para pegar al publicar: banda, fecha y hora, sala y localización, «Algo más» y el enlace.
- En español y en inglés: sale en el idioma del navegador y el botón ES / EN de arriba lo cambia (también las fechas del póster). Los textos están en `src/i18n.js`.
- Formatos: A3 a 290 ppp (3400 × 4808), post (1080 × 1350) y story (1080 × 1920).
- Se puede instalar como app y abrir sin conexión. El recortador queda guardado tras usarlo una vez.

## Añadir un estilo

Crea una función en `src/styles/`, como `grunge.js` o `pop.js`, y regístrala en `STYLES`, en `src/render.js`. Las piezas comunes están en `src/styles/kit.js`. Se dibuja en unidades de 1000 de ancho y todo el azar sale de `rng`, para que la vista previa y el PNG coincidan.

## Pruebas

```sh
npx playwright install chromium   # la primera vez
npm test                          # compila y prueba la versión de producción
npm test -- order undo            # solo algunas
npm test -- --url https://band-poster-creator.github.io/   # contra la web publicada
npm run perf                      # velocidad con el procesador 4 veces más lento
```

Son pruebas de punta a punta en `test/`: recortan fotos de verdad, arrastran y reordenan, descargan PNG y PDF, comprueban la app sin conexión y la accesibilidad con axe. Si está instalado Ghostscript, además abren el PDF. Las capturas y registros quedan en `test/out`. La foto de prueba es la de la astronauta Eileen Collins (NASA, dominio público), que trae scikit-image como imagen de ejemplo.

## Publicar

Cada cambio en `main` se publica solo en GitHub Pages.

## Créditos

Hecho por [r-dvl](https://github.com/r-dvl).

## Licencia

AGPL-3.0, la misma que `@imgly/background-removal`, el recortador de fondos.
