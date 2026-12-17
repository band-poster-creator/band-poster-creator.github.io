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
- Formatos: A3 a 290 ppp (3400 × 4808), post (1080 × 1350) y story (1080 × 1920).

## Añadir un estilo

Crea una función en `src/styles/`, como `grunge.js` o `pop.js`, y regístrala en `STYLES`, en `src/render.js`. Se dibuja en unidades de 1000 de ancho y todo el azar sale de `rng`, para que la vista previa y el PNG coincidan.

## Publicar

Cada cambio en `main` se publica solo en GitHub Pages.

## Licencia

AGPL-3.0, la misma que `@imgly/background-removal`, el recortador de fondos.
