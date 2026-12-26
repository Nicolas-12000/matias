// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Dibuja los íconos desde public/brand/matias.svg. Se corre a mano cuando cambia el emblema (`pnpm icons`)
// con el build servido en 4173: la imagen para compartir usa las fuentes reales de la portada.
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const BLUE = "#2F5F78"; // tokens: `data` claro
const art = readFileSync("public/brand/matias.svg", "utf8");
const bold = art.match(/<symbol id="bold"[\s\S]*?<\/symbol>/)[0].replace(/<\/?symbol[^>]*>/g, "");
const vars = "--fur:#F7F4EF;--ink:#1C1B19";

/** `scale` es cuánto del lienzo ocupa la cabeza; `radius`, la esquina (0 cuando la recorta el sistema). */
const tile = ({ scale, radius, color = BLUE }) => {
  const size = 200 * scale;
  const at = (200 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" style="${vars}"><rect width="200" height="200" rx="${radius}" fill="${color}"/><svg x="${at}" y="${at}" width="${size}" height="${size}" viewBox="17 32 166 168">${bold}</svg></svg>`;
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
const tab = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" style="${vars}"><clipPath id="t"><rect width="200" height="200" rx="44"/></clipPath><g clip-path="url(#t)"><rect width="200" height="200" fill="${BLUE}"/><svg x="6" y="12" width="188" height="188" viewBox="28 34 144 144" overflow="visible">${bold}</svg></g></svg>`;
const rounded = tile({ scale: 0.88, radius: 44 });
writeFileSync("src/app/icon.svg", `${tab}\n`);
const favicons = [];
for (const size of [16, 32, 48]) favicons.push({ size, data: await png(tab, size) });
writeFileSync("src/app/favicon.ico", ico(favicons));
for (const size of [192, 512]) writeFileSync(`public/brand/icon-${size}.png`, await png(rounded, size));
// iOS y Android recortan la esquina; en Android el dibujo cabe en el círculo central del 80 %.
writeFileSync("src/app/apple-icon.png", await png(tile({ scale: 0.8, radius: 0 }), 180));
writeFileSync("public/brand/icon-maskable-384.png", await png(tile({ scale: 0.64, radius: 0 }), 384));

// Los dibujos de los avisos (REQ-PUSH-8). Android pinta la insignia de un solo color y solo mira su transparencia.
const symbol = (id) => art.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`))[0].replace(/<\/?symbol[^>]*>/g, "");
const notice = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" style="${vars}"><clipPath id="t"><rect width="200" height="200" rx="44"/></clipPath><g clip-path="url(#t)"><rect width="200" height="200" fill="${BLUE}"/>${body}</g></svg>`;
const head = (x, y, size) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="17 32 166 168">${bold}</svg>`;
const line = `stroke="#1C1B19" stroke-width="5" stroke-linejoin="round"`;
const plates = [[22, 116, 14, 56], [38, 104, 18, 80], [144, 104, 18, 80], [164, 116, 14, 56]].map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#F7F4EF" ${line}/>`).join("");
const notices = {
  workout: `${head(38, 14, 124)}<rect x="8" y="138" width="184" height="12" rx="6" fill="#F7F4EF" ${line}/>${plates}`,
  rest: `<svg x="10" y="48" width="180" height="104" viewBox="20 60 276 134">${symbol("lying-body")}${symbol("lying-paws")}<g transform="translate(0 26)">${["head", "eyes-closed", "ear-left", "ear-right"].map(symbol).join("")}</g></svg>`,
  "weigh-in": `${head(40, 10, 120)}<rect x="30" y="126" width="140" height="56" rx="14" fill="#F7F4EF" ${line}/><path d="M72 160a28 28 0 0 1 56 0Z" fill="${BLUE}" ${line}/><path d="M100 158L112 142" stroke="#F7F4EF" stroke-width="5" stroke-linecap="round"/>`,
};
for (const [name, body] of Object.entries(notices)) writeFileSync(`public/brand/notice-${name}.png`, await png(notice(body), 192));
writeFileSync("public/brand/notice-badge.png", await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="17 32 166 168" style="--fur:#fff;--ink:#000"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="220">${bold}</mask><rect width="200" height="220" fill="#fff" mask="url(#m)"/></svg>`, 96));

// La imagen para compartir se ve casi siempre a 300 px de ancho en un chat: emblema grande y una sola frase.
const [, title, note] = readFileSync("packages/i18n/src/site.ts", "utf8").match(/share: \{ title: "([^"]+)", note: "([^"]+)"/);
const share = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: "light" });
await share.goto("http://127.0.0.1:4173/about");
await share.evaluate(({ title, note }) => {
  const emblem = document.querySelector(".emblem");
  const text = document.createElement("div");
  text.innerHTML = `<p style="margin:0;font:500 76px/80px var(--font-newsreader);letter-spacing:-.01em">${title}</p><p style="margin:28px 0 0;font:400 30px/40px var(--font-inter);color:var(--text-muted)">${note}</p>`;
  Object.assign(emblem.style, { width: "566px", height: "566px", maxWidth: "none", flex: "none" });
  Object.assign(document.body.style, { display: "flex", alignItems: "center", gap: "48px", padding: "0 56px 0 32px", height: "630px", overflow: "hidden" });
  document.body.replaceChildren(emblem, text);
}, { title, note });
await share.waitForTimeout(400);
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");
const save = async (path, shot) => writeFileSync(path, await sharp(shot).png({ palette: true, colours: 32, effort: 10 }).toBuffer());
// Con paleta pesa una fracción: es arte plano de pocos tonos, y en un chat aparece al instante.
await save("public/brand/share.png", await share.screenshot());
// La pantalla de inicio: solo Matías, sobre el color del menú de cada tema (tokens: `surface`), para que no se note dónde acaba la imagen (REQ-SITE-8).
for (const [theme, color] of [["light", "#FFFDFA"], ["dark", "#1B1A18"]]) await save(`public/brand/splash-${theme}.png`, await png(tile({ scale: 0.64, radius: 0, color }), 1024));

// La cabecera del correo de invitación (infra/terraform/aws/emails), al doble de su ancho de 560.
const invitation = await browser.newPage({ viewport: { width: 1120, height: 640 }, colorScheme: "dark" });
await invitation.goto("http://127.0.0.1:4173/about");
await invitation.evaluate(() => {
  const emblem = document.querySelector(".emblem");
  Object.assign(emblem.style, { width: "500px", height: "500px", maxWidth: "none" });
  Object.assign(document.body.style, { display: "grid", placeItems: "center", height: "640px", overflow: "hidden", background: "var(--bg)" });
  const rule = () => Object.assign(document.createElement("div"), { style: "position:absolute;top:50%;width:200px;border-top:2px solid var(--text-muted)" });
  const [left, right] = [rule(), rule()];
  left.style.left = "56px"; right.style.right = "56px";
  document.body.replaceChildren(left, emblem, right);
});
await invitation.waitForTimeout(400);
await save("public/brand/invitation.png", await invitation.screenshot());
await browser.close();
