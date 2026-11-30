/**
 * check-dist.js — Verifica que cada ruta local referenciada en los HTML y CSS
 * de dist/ exista. Lo corre el build al final; también: node scripts/check-dist.js
 *
 * Revisa src/href/url() y los íconos del manifest. Ignora comentarios HTML,
 * URLs externas, anclas, mailto:/tel: y /api/ (función serverless).
 */
const fs = require("fs");
const path = require("path");

function run() {
  const { PAGES, DIST } = require("./build.js");
  const broken = [];

  const check = (from, ref) => {
    let clean = ref.split("#")[0].split("?")[0];
    if (!clean || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(clean) || clean.startsWith("/api/")) return;
    if (clean === "/") clean = "/index.html";
    const base = clean.startsWith("/") ? DIST : path.dirname(path.join(DIST, from));
    const target = path.join(base, decodeURI(clean));
    if (!fs.existsSync(target)) broken.push(`${from} → ${ref}`);
  };

  PAGES.forEach((page) => {
    const html = fs.readFileSync(path.join(DIST, page), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    for (const m of html.matchAll(/\s(?:src|href|poster)=["']([^"']+)["']/g)) check(page, m[1]);
    for (const m of html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) check(page, m[1]);
  });

  const css = fs.readFileSync(path.join(DIST, "styles.css"), "utf8");
  for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    if (!m[1].startsWith("data:")) check("styles.css", m[1]);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(DIST, "site.webmanifest"), "utf8"));
  (manifest.icons || []).forEach((icon) => check("site.webmanifest", icon.src));
  if (manifest.start_url) check("site.webmanifest", manifest.start_url);

  return broken;
}

module.exports = { run };

if (require.main === module) {
  const broken = run();
  if (broken.length) {
    console.error("Referencias rotas en dist/:\n  " + broken.join("\n  "));
    process.exit(1);
  }
  console.log("dist/: sin referencias rotas");
}
