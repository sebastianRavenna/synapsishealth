# Synapsis Health — Website

Sitio web institucional para **Synapsis Health**, consultora especializada en evaluación de tecnologías sanitarias (ETES), análisis estructurado y apoyo a la toma de decisiones en salud.

## Stack técnico

| Capa       | Tecnología                        |
|------------|-----------------------------------|
| Frontend   | HTML5 + Tailwind CSS v3 + Vanilla JS |
| Backend    | Función serverless en Vercel (`api/contact.js`, solo formulario) |
| Build tool | Tailwind CLI                      |
| Fonts      | Canela (logo, licencia requerida) + Jost (headings) + DM Sans (body) |
| Deploy     | Vercel (estático desde `dist/` + función serverless) |

## Estructura

```
synapsis-health/
├── src/
│   ├── index.html              # Landing principal
│   ├── servicios.html          # Servicios con sidebar navegable
│   ├── equipo.html             # Equipo con bios expandibles
│   ├── css/
│   │   └── input.css           # Tailwind directives + custom components
│   ├── js/
│   │   └── main.js             # Menu, scroll, tabs, form handler
│   └── assets/
│       ├── img/                # Fotos (provee el cliente)
│       └── icons/              # Isotipo SVG + favicons
├── public/
│   └── styles.css              # Output de Tailwind (generado)
├── api/
│   └── contact.js              # Función serverless: POST /api/contact
├── tailwind.config.js
├── package.json
└── README.md
```

## Setup

```bash
# 1. Instalar dependencias del frontend
npm install

# 2. Dev mode (watch de Tailwind)
npm run dev

# 3. Build para producción
npm run build

# 4. Tests de la API de contacto
npm test
```

## Build y deploy (Vercel)

`npm run build` (`scripts/build.js`) genera `dist/` con **solo** lo publicable:
`index.html`, `equipo.html`, `servicios.html`, `404.html`, `styles.css`, `assets/`,
`robots.txt`, `sitemap.xml`, `site.webmanifest` y, en `js/`, los scripts que
alguna página carga, minificados (`nombre.min.js`). Vercel sirve `dist/`
(`outputDirectory` en `vercel.json`); el resto del repo no se publica.

- Los HTML fuente referencian `js/nombre.js` y `styles.css` sin `?v=`; el build
  los apunta a los `.min.js` y agrega `?v=<hash>` a todo CSS, JS e imagen local
  (`scripts/cachebust.js`), sin tocar los fuentes.
- El build falla si algún HTML o CSS de `dist/` referencia un archivo local que
  no existe (`scripts/check-dist.js`).
- La CSP no permite scripts inline: todo JS nuevo va en `js/` (ver `js/ga.js`).

El formulario usa la función serverless `api/contact.js`. Las variables de
entorno están documentadas en `.env.example`. Tests: `npm test`.

## Notas importantes para el desarrollador

### Tipografía del logo
La marca usa **Canela** (serif de alto contraste). Es una fuente de pago.
- Licencia web: https://commercialtype.com/catalog/canela
- Si no se adquiere, usar **Playfair Display** o **Cormorant Garamond** como fallback temporal.
- En el código está marcado con `font-logo` y comentarios `/* CANELA */`.

### Imágenes
Todos los placeholders están marcados con `<!-- IMG: descripción -->`.
El cliente debe proveer fotos de equipo y contextuales.

### Isotipo SVG
El isotipo está inline en el HTML para poder controlarlo con CSS.
Reemplazar el placeholder con el SVG definitivo del logo elegido.

### Formulario
POST a `/api/contact` con JSON: `{ nombre, email, organizacion, mensaje }`.
`api/contact.js` envía el email via SMTP (variables en `.env.example`).

### Paleta

| Token         | Hex       | Uso                        |
|---------------|-----------|----------------------------|
| graphite-950  | #111111   | Énfasis máximo             |
| graphite-900  | #1A1A1A   | Fondos oscuros             |
| graphite-800  | #2D2D2D   | Texto principal            |
| graphite-700  | #3D3D3D   | Texto secundario           |
| graphite-600  | #4A4A4A   | Subtítulos                 |
| graphite-500  | #5C5C5C   | Body text                  |
| graphite-400  | #7A7A7A   | Texto muted                |
| graphite-300  | #9A9A9A   | Labels, captions           |
| graphite-200  | #BCBCBC   | Bordes                     |
| graphite-100  | #E0E0E0   | Separadores                |
| graphite-50   | #F2F2F2   | Fondos alternativos        |
