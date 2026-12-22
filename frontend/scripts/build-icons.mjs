// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Dibuja los íconos desde public/brand/matias.svg. Se corre a mano cuando cambia el emblema (`pnpm icons`)
// con el build servido en 4173: la imagen para compartir usa las fuentes reales de la portada.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";

const NAVY = "#24364F"; // tokens: accent claro, el fondo del ícono en el emblema aprobado
const art = readFileSync("public/brand/matias.svg", "utf8");
const bold = art.match(/<symbol id="bold"[\s\S]*?<\/symbol>/)[0].replace(/<\/?symbol[^>]*>/g, "");
const vars = "--fur:#F7F4EF;--ink:#1C1B19";

/** `scale` es cuánto del lienzo ocupa la cabeza; `radius`, la esquina (0 cuando la recorta el sistema). */
const tile = ({ scale, radius }) => {
  const size = 200 * scale;
  const at = (200 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" style="${vars}"><rect width="200" height="200" rx="${radius}" fill="${NAVY}"/><svg x="${at}" y="${at}" width="${size}" height="${size}" viewBox="17 32 166 168">${bold}</svg></svg>`;
};

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH });
const page = await browser.newPage();
async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}body>svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  return page.screenshot({ omitBackground: true });
}

/** ICO con PNG adentro: lo leen todos los navegadores actuales. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

// La pestaña mide 16 px: ahí solo cabe la cara, sin collar, y el pelaje sale por abajo del marco.
const tab = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" style="${vars}"><clipPath id="t"><rect width="200" height="200" rx="44"/></clipPath><g clip-path="url(#t)"><rect width="200" height="200" fill="${NAVY}"/><svg x="6" y="12" width="188" height="188" viewBox="28 34 144 144" overflow="visible">${bold}</svg></g></svg>`;
const rounded = tile({ scale: 0.88, radius: 44 });
writeFileSync("src/app/icon.svg", `${tab}\n`);
const favicons = [];
for (const size of [16, 32, 48]) favicons.push({ size, data: await png(tab, size) });
writeFileSync("src/app/favicon.ico", ico(favicons));
for (const size of [192, 512]) writeFileSync(`public/brand/icon-${size}.png`, await png(rounded, size));
// iOS y Android recortan la esquina; en Android el dibujo cabe en el círculo central del 80 %.
writeFileSync("src/app/apple-icon.png", await png(tile({ scale: 0.8, radius: 0 }), 180));
writeFileSync("public/brand/icon-maskable-512.png", await png(tile({ scale: 0.64, radius: 0 }), 512));

const share = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
await share.goto("http://127.0.0.1:4173/about");
await share.evaluate(() => {
  const emblem = document.querySelector(".emblem");
  const title = document.createElement("p");
  title.textContent = document.querySelector("meta[name=share-title]")?.content ?? "";
  Object.assign(title.style, { font: "500 72px/76px var(--font-newsreader)", margin: "0", maxWidth: "560px", textWrap: "balance" });
  Object.assign(emblem.style, { width: "440px", height: "440px", flex: "none" });
  Object.assign(document.body.style, { display: "flex", alignItems: "center", justifyContent: "center", gap: "72px", height: "630px", overflow: "hidden" });
  document.body.replaceChildren(emblem, title);
});
await share.waitForTimeout(400);
writeFileSync("src/app/opengraph-image.png", await share.screenshot());
await browser.close();
