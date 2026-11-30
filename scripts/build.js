/**
 * build.js — Genera dist/ con SOLO lo que se publica.
 *
 * Vercel sirve dist/ (ver vercel.json). Todo lo que no esté en las listas de
 * abajo (backend/, scripts/, *.md, borradores *_N.html, data/, etc.) queda
 * fuera del sitio. La función serverless api/ no pasa por acá: Vercel la toma
 * de la raíz del repo.
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

const FILES = [
  "index.html",
  "equipo.html",
  "servicios.html",
  "robots.txt",
  "sitemap.xml",
  "site.webmanifest",
];
const DIRS = ["js", "assets"];
const SKIP = new Set([".gitkeep", ".DS_Store"]);

const run = (cmd) => execSync(cmd, { cwd: ROOT, stdio: "inherit" });

// 1. dist/ limpio
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST);

// 2. Copiar lo publicable
FILES.forEach((file) => fs.copyFileSync(path.join(ROOT, file), path.join(DIST, file)));
DIRS.forEach((dir) =>
  fs.cpSync(path.join(ROOT, dir), path.join(DIST, dir), {
    recursive: true,
    filter: (src) => !SKIP.has(path.basename(src)),
  })
);

// 3. CSS y JS minificado, directo a dist/
run("npx tailwindcss -i ./css/input.css -o ./dist/styles.css --minify");
run("npx terser js/main.js -o dist/js/main.min.js -c -m");
run("npx terser js/i18n.js -o dist/js/i18n.min.js -c -m");

// 4. Cache-busting sobre los HTML de dist/
require("./cachebust.js");

console.log("Build listo en dist/");
