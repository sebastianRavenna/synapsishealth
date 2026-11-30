/**
 * build.js — Genera dist/ con SOLO lo que se publica.
 *
 * Vercel sirve dist/ (ver vercel.json). Todo lo que no esté en las listas de
 * abajo (scripts/, *.md, borradores *_N.html, data/, etc.) queda
 * fuera del sitio. La función serverless api/ no pasa por acá: Vercel la toma
 * de la raíz del repo.
 *
 * Pasos: copiar páginas y assets → compilar Tailwind → minificar los JS que
 * las páginas cargan y apuntar los HTML a los .min.js → cache-busting →
 * chequeo de referencias rotas.
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// Páginas que se publican. cachebust.js y check-dist.js usan la misma lista.
const PAGES = ["index.html", "equipo.html", "servicios.html", "404.html"];
const FILES = ["robots.txt", "sitemap.xml", "site.webmanifest"];
const DIRS = ["assets"];
const SKIP = new Set([".gitkeep", ".DS_Store"]);

const run = (cmd) => execSync(cmd, { cwd: ROOT, stdio: "inherit" });
const withoutComments = (html) => html.replace(/<!--[\s\S]*?-->/g, "");

function build() {
  // 1. dist/ limpio
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST, "js"), { recursive: true });

  // 2. Copiar lo publicable
  [...PAGES, ...FILES].forEach((file) =>
    fs.copyFileSync(path.join(ROOT, file), path.join(DIST, file))
  );
  DIRS.forEach((dir) =>
    fs.cpSync(path.join(ROOT, dir), path.join(DIST, dir), {
      recursive: true,
      filter: (src) => !SKIP.has(path.basename(src)),
    })
  );

  // 3. CSS
  run("npx tailwindcss -i ./css/input.css -o ./dist/styles.css --minify");

  // 4. JS: se publican solo los scripts que alguna página carga, minificados.
  //    Los fuentes usan js/nombre.js; en dist/ pasan a js/nombre.min.js.
  const scripts = new Set();
  const pages = PAGES.map((page) => {
    const file = path.join(DIST, page);
    const html = fs.readFileSync(file, "utf8");
    const re = /<script\b[^>]*\ssrc="(?:\.\/|\/)?js\/([\w-]+)\.js"/g;
    for (const m of withoutComments(html).matchAll(re)) scripts.add(m[1]);
    return { file, html };
  });
  scripts.forEach((name) =>
    run(`npx terser js/${name}.js -o dist/js/${name}.min.js -c -m`)
  );
  pages.forEach(({ file, html }) => {
    scripts.forEach((name) => {
      html = html.replace(
        new RegExp(`(<script\\b[^>]*\\ssrc="(?:\\./|/)?js/)${name}\\.js"`, "g"),
        `$1${name}.min.js"`
      );
    });
    fs.writeFileSync(file, html);
  });
  console.log("JS minificado:", [...scripts].map((n) => `${n}.min.js`).join(", "));

  // 5. Cache-busting sobre los HTML de dist/
  require("./cachebust.js").run();

  // 6. Ninguna referencia local rota
  const broken = require("./check-dist.js").run();
  if (broken.length) {
    console.error("Referencias rotas en dist/:\n  " + broken.join("\n  "));
    process.exit(1);
  }

  console.log("Build listo en dist/");
}

module.exports = { PAGES, DIST };

if (require.main === module) build();
