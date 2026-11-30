/**
 * cachebust.js — Agrega ?v=<hash> a TODAS las referencias locales de CSS, JS
 * e imágenes de los HTML de dist/.
 *
 * Los estáticos se sirven con caché inmutable de un año (vercel.json), así que
 * cada referencia necesita un hash para que un cambio de contenido llegue al
 * navegador. No hay lista de archivos: se toma lo que cada HTML referencia en
 * src="", href="" y url(), incluido el <style> inline.
 *
 * Trabaja SOLO sobre dist/: los fuentes no se modifican. El hash sale del
 * contenido del archivo, así que solo cambia cuando el archivo cambia.
 */
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const EXT = "css|js|png|jpe?g|webp|gif|svg|ico";
// Ruta local (./x, /x o x) dentro de styles.css, js/ o assets/, con ?v= opcional
const LOCAL = `((?:\\./|/)?(?:styles\\.css|(?:js|assets)/[^"'?)]+\\.(?:${EXT})))(?:\\?v=[a-f0-9]*)?`;
const ATTR_RE = new RegExp(`((?:src|href)=["'])${LOCAL}(["'])`, "g");
const URL_RE = new RegExp(`(url\\(["']?)${LOCAL}(["']?\\))`, "g");

function run() {
  const { PAGES, DIST } = require("./build.js");
  const hashes = {};

  /** Hash corto (8 chars) del contenido del archivo; null si no existe */
  const hashOf = (ref) => {
    const rel = decodeURI(ref.replace(/^\.?\//, ""));
    if (!(rel in hashes)) {
      const file = path.join(DIST, rel);
      hashes[rel] = fs.existsSync(file)
        ? crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex").slice(0, 8)
        : null;
    }
    return hashes[rel];
  };

  const bust = (_match, pre, ref, post) => {
    const h = hashOf(ref);
    return h ? `${pre}${ref}?v=${h}${post}` : `${pre}${ref}${post}`;
  };

  PAGES.forEach((page) => {
    const file = path.join(DIST, page);
    if (!fs.existsSync(file)) return;
    const html = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, html.replace(ATTR_RE, bust).replace(URL_RE, bust));
  });

  const done = Object.keys(hashes).filter((f) => hashes[f]);
  console.log(`Cache-bust: ${done.length} archivos con ?v=<hash>`);
}

module.exports = { run };
