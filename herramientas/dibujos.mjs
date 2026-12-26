// Dibujos propios de los platos que no tienen foto. Uso: node herramientas/dibujos.mjs
// Escribe dibujos/<plato>.svg (1200 x 800). Después, herramientas/fotos.py los convierte en imágenes.
// Para un plato nuevo, añade una función a DIBUJOS con las mismas piezas: así todos parecen de la misma mano.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CARPETA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dibujos');
const n1 = (x) => Number(x.toFixed(1));
const azar = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const entre = (R, a, b) => a + R() * (b - a);
const rad = (g) => g * Math.PI / 180;
const elige = (R, l) => l[Math.floor(R() * l.length)];

/* ---- Formas ---- */
function cerrada(p) {
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 0; i < p.length; i++) {
    const [a, b, c, e] = [p[(i - 1 + p.length) % p.length], p[i], p[(i + 1) % p.length], p[(i + 2) % p.length]];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return `${d}Z`;
}
function abierta(p) {
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return d;
}
// Mancha redondeada e irregular.
function mancha(R, cx, cy, rx, ry = rx, ir = 0.09, n = 10, giro = 0) {
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, k = 1 + (R() - 0.5) * 2 * ir, x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k, g = rad(giro);
    p.push([cx + x * Math.cos(g) - y * Math.sin(g), cy + x * Math.sin(g) + y * Math.cos(g)]);
  }
  return cerrada(p);
}
// Rectángulo blando.
function bloque(R, cx, cy, w, h, ir = 0.05, giro = 0) {
  const p = [[-0.5, -0.38], [-0.36, -0.5], [0, -0.52], [0.36, -0.5], [0.5, -0.38], [0.52, 0], [0.5, 0.38], [0.36, 0.5], [0, 0.52], [-0.36, 0.5], [-0.5, 0.38], [-0.52, 0]];
  const g = rad(giro);
  return cerrada(p.map(([x, y]) => { const X = (x + (R() - 0.5) * ir) * w, Y = (y + (R() - 0.5) * ir) * h; return [cx + X * Math.cos(g) - Y * Math.sin(g), cy + X * Math.sin(g) + Y * Math.cos(g)]; }));
}
const P = (d, relleno, mas = '') => `<path d="${d}" fill="${relleno}"${mas ? ` ${mas}` : ''}/>`;
const L = (d, color, w, mas = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${mas ? ` ${mas}` : ''}/>`;
const C = (x, y, r, relleno, mas = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${relleno}"${mas ? ` ${mas}` : ''}/>`;
const E = (x, y, rx, ry, relleno, mas = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(rx)}" ry="${n1(ry)}" fill="${relleno}"${mas ? ` ${mas}` : ''}/>`;
// Si una pieza va girada, la luz se aplica por fuera del giro: así todas reciben la luz del mismo lado.
const G = (t, mas = '') => { const m = /^(transform="[^"]*") (filter="[^"]*")$/.exec(mas); return m ? `<g ${m[2]}><g ${m[1]}>${t}</g></g>` : `<g${mas ? ` ${mas}` : ''}>${t}</g>`; };
const en = (x, y, giro = 0, k = 1) => `transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(giro)})${k === 1 ? '' : ` scale(${k})`}"`;
const lin = (id, x1, y1, x2, y2, ...p) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${p.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
const cir = (id, x, y, r, ...p) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${p.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</radialGradient>`;

/* ---- Luz: todas las piezas se iluminan desde arriba a la izquierda ---- */
function volumen(id, { blur = 7, alto = 5, brillo = 0.5, exp = 22, ruido = 0, frec = 0.05, ambiente = 0.34, sombra = [5, 8, 6, 0.32] } = {}) {
  return `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="${blur}" result="a"/>
${ruido ? `<feTurbulence type="fractalNoise" baseFrequency="${frec}" numOctaves="4" seed="7" result="t"/><feColorMatrix in="t" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${ruido} 0 0 0 0" result="t2"/><feComposite in="a" in2="t2" operator="arithmetic" k2="1" k3="1" k4="${-ruido / 2}" result="h"/>` : '<feOffset in="a" result="h"/>'}
<feDiffuseLighting in="h" surfaceScale="${alto}" diffuseConstant="1.24" lighting-color="#fff" result="d"><feDistantLight azimuth="225" elevation="54"/></feDiffuseLighting>
<feComposite in="d" in2="SourceGraphic" operator="arithmetic" k1="${1 - ambiente}" k3="${ambiente}" result="m"/>
<feComposite in="m" in2="SourceAlpha" operator="in" result="m2"/>
<feSpecularLighting in="h" surfaceScale="${alto}" specularConstant="${brillo}" specularExponent="${exp}" lighting-color="#fff" result="s"><feDistantLight azimuth="225" elevation="48"/></feSpecularLighting>
<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>
<feGaussianBlur in="SourceAlpha" stdDeviation="${sombra[2]}" result="z"/><feOffset in="z" dx="${sombra[0]}" dy="${sombra[1]}" result="z1"/>
<feColorMatrix in="z1" values="0 0 0 0 .18 0 0 0 0 .07 0 0 0 0 .05 0 0 0 ${sombra[3]} 0" result="z2"/>
<feMerge><feMergeNode in="z2"/><feMergeNode in="m2"/><feMergeNode in="s2"/></feMerge></filter>`;
}
// Tostado irregular dentro de una forma.
const tostado = (id, color, frec, umbral, fuerza = 4, semilla = 3) => { const c = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(3)); return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${frec}" numOctaves="4" seed="${semilla}"/><feColorMatrix values="0 0 0 0 ${c[0]} 0 0 0 0 ${c[1]} 0 0 0 0 ${c[2]} ${fuerza} 0 0 0 ${-umbral * fuerza}"/><feComposite in2="SourceGraphic" operator="in"/></filter>`; };
const difumina = (id, d) => `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${d}"/></filter>`;

const COMUN = [
  volumen('v1', { blur: 2.2, alto: 2.4, brillo: 0.5, sombra: [2, 3, 2, 0.34] }),
  volumen('v2', { blur: 5, alto: 5, brillo: 0.45, sombra: [4, 6, 4, 0.34] }),
  volumen('v3', { blur: 11, alto: 11, brillo: 0.4, sombra: [7, 11, 8, 0.36] }),
  volumen('v4', { blur: 24, alto: 26, brillo: 0.3, exp: 14, sombra: [10, 16, 12, 0.34] }),
  difumina('d4', 4), difumina('d12', 12), difumina('d26', 26),
  cir('loza', 0.42, 0.36, 0.72, [0, '#ffffff'], [0.7, '#fbf8f5'], [1, '#e6dfd9']),
  cir('hondo', 0.6, 0.64, 0.62, [0, '#ffffff'], [0.75, '#f7f3ef'], [1, '#e7e0da']),
  '<pattern id="lino" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1.5h6M0 4.5h6" stroke="#fff" stroke-opacity=".16"/><path d="M1.5 0v6M4.5 0v6" stroke="#000" stroke-opacity=".035"/></pattern>'
].join('');

/* ---- Mesa y vajilla ---- */
const mesa = (a, b) => `<defs>${cir('mesa', 0.36, 0.28, 0.95, [0, a], [1, b])}</defs><rect width="1200" height="800" fill="url(#mesa)"/><rect width="1200" height="800" fill="url(#lino)"/>`;
const plato = (r = 338, x = 600, y = 400) => C(x + 16, y + 26, r, '#3a1420', 'opacity=".3" filter="url(#d12)"') + C(x, y, r, 'url(#loza)') + C(x, y, r - 5, 'none', 'stroke="#fff" stroke-width="5" opacity=".9"') + C(x, y, r * 0.755, 'url(#hondo)', 'stroke="#ddd4cd" stroke-width="2.5"') + C(x + 2, y + 3, r * 0.755, 'none', 'stroke="#fff" stroke-width="3" opacity=".8"');
const cazuela = (r = 330, x = 600, y = 400) => `<defs>${cir('barro', 0.35, 0.3, 0.85, [0, '#d98352'], [0.6, '#b85c31'], [1, '#8e3f1e'])}${cir('barro2', 0.62, 0.66, 0.6, [0, '#a34e28'], [1, '#6f2c14'])}</defs>`
  + G([-1, 1].map((s) => P(bloque(azar(4), x + s * (r + 18), y, 74, 170, 0), 'url(#barro)')).join(''), 'filter="url(#v3)"')
  + G(C(x, y, r, 'url(#barro)'), 'filter="url(#v3)"') + C(x, y, r - 27, 'url(#barro2)') + C(x, y, r - 13, 'none', 'stroke="#f0ae84" stroke-width="5" opacity=".55"');

/* ---- Piezas que se repiten ---- */
const ajo = (x, y, g = 0, k = 1) => G(P('M0-46C22-34 34-6 30 18C27 38 12 46 0 46C-12 46-27 38-30 18C-34-6-22-34 0-46Z', '#fbf3ea') + L('M-2-40C-14-12-14 16-6 42M6-36C16-10 16 16 8 40', '#d9b9c4', 2.4, 'opacity=".8"') + P('M-9 41C-4 47 5 47 10 41C6 36-5 36-9 41Z', '#d8c3a8'), `${en(x, y, g, k)} filter="url(#v2)"`);
const lamina = (x, y, g = 0, k = 1) => G(P('M0-20C13-17 17-2 13 11C9 20-9 20-13 11C-17-2-13-17 0-20Z', '#f3cf83', 'stroke="#b9781f" stroke-width="3"') + L('M0-9C3-2 2 5 0 10', '#d59a3e', 2.6), `${en(x, y, g, k)} filter="url(#v1)"`);
const laurel = (x, y, g = 0, k = 1) => G(P('M0-92C34-58 38 20 0 88C-38 20-34-58 0-92Z', '#6f8a3f') + L('M0-86V104', '#c9d59a', 3.4) + L('M0-50L20-68M0-50L-20-68M0-18L27-40M0-18L-27-40M0 16L26-6M0 16L-26-6M0 48L17 32M0 48L-17 32', '#a9bb74', 1.8, 'opacity=".8"'), `${en(x, y, g, k)} filter="url(#v2)"`);
const almendra = (x, y, g = 0, k = 1) => G(P('M0-38C20-22 25 6 16 26C10 38-10 38-16 26C-25 6-20-22 0-38Z', '#b87439') + L('M-3-30C-10-8-10 12-6 30M4-28C12-8 12 12 8 28M0-34V32', '#8d5122', 1.8, 'opacity=".6"'), `${en(x, y, g, k)} filter="url(#v2)"`);
const almendraPelada = (x, y, g = 0, k = 1) => G(P('M0-34C17-20 21 6 14 23C8 33-8 33-14 23C-21 6-17-20 0-34Z', '#f8e6c1') + L('M0-26C3-8 3 10 0 26', '#e2c48c', 2), `${en(x, y, g, k)} filter="url(#v1)"`);
const pinon = (x, y, g = 0, k = 1) => G(P('M0-19C7-11 9 4 6 12C4 18-4 18-6 12C-9 4-7-11 0-19Z', '#fbeac6') + P('M-4 13C-2 17 2 17 4 13C2 11-2 11-4 13Z', '#c98f45'), `${en(x, y, g, k)} filter="url(#v1)"`);
const garbanzo = (x, y, g = 0, k = 1) => G(P('M0-27C6-31 13-24 12-20C24-14 26 6 18 16C9 27-10 27-19 16C-27 5-24-14-10-21C-7-24-4-25 0-27Z', '#ecc98d') + L('M1-22C-1-8 1 6-3 20', '#c4934c', 2.2, 'opacity=".7"'), `${en(x, y, g, k)} filter="url(#v2)"`);
const nuez = (x, y, g = 0, k = 1) => G(P('M0-34C14-40 32-26 31-8C38 6 28 30 8 32C4 38-6 38-9 32C-30 30-38 6-31-8C-33-26-14-40 0-34Z', '#c08a4e') + L('M0-32V32M-8-26C-20-20-12-8-22-4C-28 2-16 10-22 18M-9-8C-14 2-6 10-12 24M8-26C20-20 12-8 22-4C28 2 16 10 22 18M9-8C14 2 6 10 12 24', '#8a5524', 3.4, 'opacity=".75"'), `${en(x, y, g, k)} filter="url(#v2)"`);
function trozoNuez(R, x, y, k = 1) { return G(P(mancha(R, 0, 0, 17, 13, 0.24, 8), elige(R, ['#b97f43', '#c8935a', '#a66d34'])) + L('M-9-3C-3-7 1 1 8-3M-7 5C-1 2 3 8 9 4', '#7d4a1d', 2.2, 'opacity=".7"'), `${en(x, y, entre(R, 0, 360), k)} filter="url(#v1)"`); }
const perejil = (x, y, g = 0, k = 1) => { const h = (a, b, r, s) => G(P('M0 4C-10 2-20-4-22-15C-15-13-13-16-14-24C-7-20-4-22 0-31C4-22 7-20 14-24C13-16 15-13 22-15C20-4 10 2 0 4Z', '#4f8a34'), en(a, b, r, s)); return G(L('M0 78C-2 40 2 20 0-10M0 34C-16 24-26 14-34 2M0 26C16 18 26 8 32-6', '#6a9c44', 4.4) + h(0, -8, 0, 1.12) + h(-36, 2, -48, 1) + h(35, -6, 48, 1) + h(-14, 30, -80, 0.6) + h(15, 24, 80, 0.6), `${en(x, y, g, k)} filter="url(#v2)"`); };
function hojitas(R, dentro, cuantas, colores = ['#4f8a34', '#3f7428', '#69a145']) { let t = ''; for (let i = 0; i < cuantas; i++) { const [x, y] = dentro(R); t += P(mancha(R, x, y, entre(R, 4, 9), entre(R, 2.5, 5), 0.35, 7, entre(R, 0, 180)), elige(R, colores)); } return G(t, 'filter="url(#v1)"'); }
const canela = (x, y, g = 0, k = 1) => G(`<rect x="-105" y="-19" width="210" height="38" rx="17" fill="#a45a2a"/>` + L('M-98-6H100M-98 7H100', '#7c3d17', 3, 'opacity=".7"') + E(-101, 0, 7, 17, '#6f3514') + L('M-101-9C-96-5-96 5-101 8', '#c98655', 2.4), `${en(x, y, g, k)} filter="url(#v2)"`);
const rodaja = (x, y, r, piel, pulpa, g = 0) => { let t = C(0, 0, r, piel) + C(0, 0, r * 0.9, '#fff6dc') + C(0, 0, r * 0.82, pulpa); for (let i = 0; i < 9; i++) { const a = rad(i * 40); t += L(`M0 0L${n1(Math.cos(a) * r * 0.82)} ${n1(Math.sin(a) * r * 0.82)}`, '#fff6dc', r * 0.05); } return G(t + C(0, 0, r * 0.1, '#fff6dc'), `${en(x, y, g)} filter="url(#v2)"`); };
const enCirculo = (cx, cy, r) => (R) => { const a = R() * 2 * Math.PI, q = Math.sqrt(R()) * r; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; };
const enCaja = (x0, y0, x1, y1) => (R) => [entre(R, x0, x1), entre(R, y0, y1)];

/* ---- Los platos ---- */
const DIBUJOS = {
  'endivias-con-queso-azul'() {
    const R = azar(11);
    let t = `<defs>${lin('endi', 0, 1, 0, 0, [0, '#fffdf0'], [0.45, '#fdf8d6'], [0.78, '#eef0a4'], [1, '#b9cf5e'])}${lin('endi2', 0, 1, 0, 0, [0, '#f4edc6'], [0.6, '#f0ecb4'], [1, '#cddc7c'])}</defs>` + mesa('#f9cdb9', '#ef9f80') + plato(352);
    const hojas = 9;
    for (let i = 0; i < hojas; i++) {
      const g = i * 360 / hojas + 8, k = 1 + (R() - 0.5) * 0.06;
      const T = `transform="translate(600 400) rotate(${n1(g)}) translate(0 -46) scale(${n1(k * 100) / 100})"`;
      t += G(P('M-15 0C-60-70-64-196 0-268C64-196 60-70 15 0C10 10-10 10-15 0Z', 'url(#endi)'), `${T} filter="url(#v3)"`);
      let c = P('M-9-14C-44-76-48-178 0-242C48-178 44-76 9-14C5-7-5-7-9-14Z', 'url(#endi2)') + L('M0-12C2-80 1-150 0-232', '#fffef2', 8, 'opacity=".9"') + L('M0-60C-14-76-24-96-29-120M0-60C14-76 24-96 29-120M0-108C-12-124-20-142-26-170M0-108C12-124 20-142 26-170', '#fffef2', 3.4, 'opacity=".75"');
      t += G(c, T);
      t += G(P(mancha(R, 0, -116, 35, 78, 0.1, 12), '#fdfcf6'), `${T} filter="url(#v2)"`);
      c = '';
      for (let j = 0; j < 13; j++) c += P(mancha(R, entre(R, -25, 25), entre(R, -184, -48), entre(R, 3, 7.5), entre(R, 2.4, 5), 0.4, 7), elige(R, ['#7d93a6', '#93a9b8', '#5f7a86']), 'opacity=".9"');
      t += G(c, T);
      c = '';
      for (const [x, y] of [[-14, -166], [16, -128], [-15, -92], [10, -62]]) c += G(`<rect x="-16" y="-16" width="32" height="32" rx="5" fill="#fff4cf"/><rect x="-16" y="-16" width="32" height="10" rx="4" fill="${elige(R, ['#c62f3d', '#b92636', '#d8434a'])}"/>`, en(x, y, entre(R, -50, 50)));
      t += G(c, `${T} filter="url(#v1)"`);
      c = '';
      for (const [x, y] of [[13, -172], [-13, -130], [15, -92], [-10, -58]]) c += P(mancha(R, x, y, 19, 14, 0.24, 8, entre(R, 0, 180)), elige(R, ['#b97f43', '#c8935a', '#a66d34'])) + L(`M${x - 9} ${y - 3}q5-5 9 0t9 0M${x - 7} ${y + 5}q5-4 8 0t7-1`, '#7d4a1d', 2.4, 'opacity=".7"');
      t += G(c, `${T} filter="url(#v1)"`);
    }
    t += C(600, 400, 50, '#fff', 'filter="url(#v2)"') + nuez(592, 388, 20, 0.72) + nuez(622, 416, 110, 0.6) + nuez(580, 424, -40, 0.55);
    return t + nuez(108, 640, 25, 1.35) + nuez(196, 712, -30, 1.15) + nuez(1094, 118, 60, 1.25) + trozoNuez(R, 1010, 72, 1.5) + trozoNuez(R, 178, 610, 1.5);
  },

  'hummus-de-calabaza'() {
    const R = azar(23);
    let t = `<defs>${cir('pure', 0.4, 0.34, 0.75, [0, '#f7b455'], [0.6, '#ee9a35'], [1, '#d97a1c'])}${cir('cuenco', 0.35, 0.3, 0.85, [0, '#4d6b74'], [0.6, '#2f4c56'], [1, '#1d343d'])}</defs>` + mesa('#f9cdb9', '#ef9f80');
    t += C(616, 428, 344, '#3a1420', 'opacity=".32" filter="url(#d12)"') + G(C(600, 400, 340, 'url(#cuenco)'), 'filter="url(#v3)"') + C(600, 400, 312, '#1b2f37') + C(600, 400, 326, 'none', 'stroke="#9fb9c1" stroke-width="4" opacity=".6"');
    t += G(P(mancha(R, 600, 402, 296, 296, 0.018, 18), 'url(#pure)'), 'filter="url(#v3)"');
    // surco de la cuchara, en espiral
    const esp = (desde, hasta, r0, paso, d = 0) => { const p = []; for (let a = desde; a <= hasta; a += 14) { const r = r0 + paso * a / 360 + d + Math.sin(rad(a * 3)) * 2.5; p.push([600 + Math.cos(rad(a - 60)) * r, 402 + Math.sin(rad(a - 60)) * r]); } return abierta(p); };
    t += L(esp(120, 1190, 34, 69), '#f6b150', 42, 'filter="url(#v3)"');
    t += G(L(esp(300, 720, 0, 69, 0), '#b98a08', 19, 'opacity=".62"') + L(esp(760, 1010, 0, 69, 0), '#b98a08', 17, 'opacity=".58"') + L(esp(330, 690, -4, 69, 0), '#f8e27a', 5, 'opacity=".75"') + L(esp(790, 980, -4, 69, 0), '#f8e27a', 5, 'opacity=".7"'));
    let pol = '';
    for (let i = 0; i < 420; i++) { const a = entre(R, 0, 360), r = Math.min(284, Math.abs(150 + (R() + R() + R() - 1.5) * 150)); pol += C(600 + Math.cos(rad(a)) * r, 402 + Math.sin(rad(a)) * r, entre(R, 1.1, 3.4), elige(R, ['#a9280f', '#c23a17', '#8e1f0c'])); }
    t += G(pol, 'opacity=".85"');
    for (const [x, y, g] of [[-34, -26, 20], [22, -40, 80], [46, 6, 150], [-6, 10, 230], [-48, 30, 300], [18, 46, 10], [70, -44, 200], [-82, -8, 100], [-22, 66, 45]]) t += garbanzo(600 + x, 400 + y, g, 1.02);
    return t + ajo(112, 652, 50, 1.25) + ajo(196, 706, 118, 1.05) + rodaja(1098, 132, 78, '#f2c21c', '#f9dc55', 12) + garbanzo(1010, 66, 40, 1) + garbanzo(1158, 240, 120, 0.95) + garbanzo(250, 632, 200, 0.95);
  },

  'trinxat-de-la-cerdanya'() {
    const R = azar(37);
    let t = `<defs>${tostado('to1', '#8a4b16', 0.021, 0.5, 5, 5)}${tostado('to2', '#c98a34', 0.012, 0.44, 4, 9)}${tostado('to3', '#5d2d0c', 0.05, 0.62, 6, 14)}${volumen('costra', { blur: 15, alto: 15, brillo: 0.26, ruido: 0.2, frec: 0.03, ambiente: 0.45, sombra: [10, 15, 10, 0.36] })}${cir('patata', 0.42, 0.36, 0.7, [0, '#f0d083'], [0.7, '#e2b25a'], [1, '#b87729'])}</defs>` + mesa('#d5e4ba', '#a6c07f') + plato(352);
    const d = mancha(R, 600, 402, 250, 250, 0.022, 20);
    let v = P(d, 'url(#patata)');
    for (let i = 0; i < 190; i++) { const [x, y] = enCirculo(600, 402, 236)(R); v += P(mancha(R, x, y, entre(R, 9, 30), entre(R, 5, 13), 0.3, 8, entre(R, 0, 180)), elige(R, ['#5f9434', '#83b04a', '#467a2a', '#9cc163', '#f9ebb8', '#f9ebb8']), `opacity="${n1(entre(R, 0.7, 1))}"`); }
    t += G(v + P(d, '#fff', 'filter="url(#to2)" opacity=".6"') + P(d, '#fff', 'filter="url(#to1)" opacity=".62"') + P(d, '#fff', 'filter="url(#to3)" opacity=".5"') + P(d, 'none', 'stroke="#7a3f12" stroke-width="16" opacity=".35"'), 'filter="url(#costra)"');
    const tira = (x, y, g, largo, k) => { const c = (o) => { const p = []; for (let i = 0; i <= 12; i++) p.push([(i / 12 - 0.5) * largo, Math.sin(i * 1.05 + k) * 13 + o + Math.sin(i * 2.3 + k) * 2]); return abierta(p); }; return G(L(c(0), '#93341f', 54) + L(c(-15), '#c2583a', 13) + L(c(-3), '#f6d9b0', 13) + L(c(10), '#b2452c', 9) + L(c(19), '#f0c795', 7) + L(c(-24), '#eebd8b', 5), `${en(x, y, g)} filter="url(#v3)"`); };
    t += tira(560, 312, -14, 300, 0.4) + tira(645, 402, 10, 320, 2.1) + tira(555, 494, -8, 290, 4);
    for (const [x, y, g] of [[440, 402, 20], [742, 300, 70], [760, 500, 140], [468, 560, 200], [640, 236, 300], [670, 570, 40]]) t += lamina(x, y, g, 1.15);
    return t + ajo(104, 656, 40, 1.3) + ajo(192, 712, 110, 1.1) + ajo(1100, 118, -30, 1.25) + hojitas(R, enCirculo(600, 402, 300), 0);
  },

  'canelons-de-sant-esteve'() {
    const R = azar(41);
    let t = `<defs>${tostado('g1', '#b8661a', 0.012, 0.52, 4, 21)}${tostado('g2', '#efb04a', 0.009, 0.42, 3, 6)}${tostado('g3', '#70350c', 0.021, 0.6, 6, 12)}${lin('fuente', 0, 0, 1, 1, [0, '#ffffff'], [0.5, '#f3efec'], [1, '#cfc7c1'])}${lin('bech', 0, 0, 1, 1, [0, '#fff3cf'], [1, '#f3d796'])}${volumen('tubo', { blur: 19, alto: 26, brillo: 0.34, exp: 15, ruido: 0.06, frec: 0.02, ambiente: 0.42, sombra: [5, 8, 10, 0.26] })}</defs>` + mesa('#d5e4ba', '#a6c07f');
    t += `<rect x="150" y="124" width="930" height="600" rx="120" fill="#3a1420" opacity=".32" filter="url(#d12)"/>`;
    t += G('<rect x="66" y="330" width="120" height="150" rx="46" fill="#ece7e3"/><rect x="1014" y="330" width="120" height="150" rx="46" fill="#ece7e3"/>', 'filter="url(#v3)"');
    t += G('<rect x="130" y="92" width="940" height="616" rx="122" fill="url(#fuente)"/>', 'filter="url(#v3)"') + '<rect x="172" y="134" width="856" height="532" rx="86" fill="#c9a86f"/>';
    const base = '<rect x="176" y="138" width="848" height="524" rx="82"';
    let v = `${base} fill="url(#bech)"/>`;
    const tubos = [];
    for (let f = 0; f < 2; f++) for (let c = 0; c < 6; c++) tubos.push(bloque(R, 247 + c * 141, 276 + f * 246, 124, 226, 0.03, (R() - 0.5) * 3));
    const tt = (rel, mas = '') => tubos.map((d) => P(d, rel, mas)).join('');
    v += G(tt('url(#bech)'), 'filter="url(#tubo)"');
    t += `<clipPath id="dentro">${base}/></clipPath>` + G(v + `${base} fill="#fff" filter="url(#g2)" opacity=".8"/>` + G(tt('#fff'), 'filter="url(#g1)" opacity=".72"') + `${base} fill="#fff" filter="url(#g1)" opacity=".25"/>` + G(tt('#fff'), 'filter="url(#g3)" opacity=".5"')
      + `${base} fill="none" stroke="#9a4f12" stroke-width="26" opacity=".5" filter="url(#d4)"/>`, 'clip-path="url(#dentro)"');
    let b = '';
    for (let i = 0; i < 46; i++) { const lado = R(); const [x, y] = lado < 0.25 ? [entre(R, 230, 970), 146] : lado < 0.5 ? [entre(R, 230, 970), 654] : lado < 0.75 ? [184, entre(R, 220, 590)] : [1016, entre(R, 220, 590)]; b += C(x + entre(R, -7, 7), y + entre(R, -7, 7), entre(R, 3, 8), '#f4cf84'); }
    t += G(b, 'filter="url(#v1)"');
    let q = '';
    for (let i = 0; i < 90; i++) { const [x, y] = enCaja(210, 172, 990, 628)(R), a = entre(R, 0, 180), l = entre(R, 9, 20); q += L(`M${n1(x)} ${n1(y)}q${n1(Math.cos(a) * l)} ${n1(Math.sin(a) * l)} ${n1(Math.cos(a + 0.7) * l * 1.6)} ${n1(Math.sin(a + 0.7) * l * 1.6)}`, elige(R, ['#ffe9a8', '#ffdf8a', '#f7c45a']), 5, 'opacity=".8"'); }
    return t + G(q, 'filter="url(#v1)"') + '<path d="M214 150C330 128 520 126 700 128" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".5" transform="translate(-14 -28)"/>';
  },

  'fricando-amb-bolets'() {
    const R = azar(53);
    let t = `<defs>${cir('salsa', 0.38, 0.32, 0.8, [0, '#a9591f'], [0.65, '#83390f'], [1, '#561f06'])}${lin('filete', 0, 0, 1, 1, [0, '#d9a066'], [0.5, '#b87238'], [1, '#8a4a1c'])}${tostado('ts', '#6b2c0b', 0.013, 0.5, 3.4, 15)}${volumen('carne', { blur: 11, alto: 11, brillo: 0.5, exp: 24, ruido: 0.16, frec: 0.03, sombra: [6, 9, 7, 0.55] })}${volumen('caldo', { blur: 5, alto: 7, brillo: 0.7, exp: 30, ruido: 0.5, frec: 0.012, sombra: [0, 0, 1, 0] })}</defs>` + mesa('#f0c2d2', '#d98ea9') + cazuela(338);
    t += G(C(600, 400, 300, 'url(#salsa)'), 'filter="url(#caldo)"');
    const carne = [[470, 250, 118, 78, -28], [650, 222, 122, 76, 12], [776, 330, 112, 76, 62], [398, 388, 114, 76, 78], [588, 366, 126, 82, -8], [742, 486, 122, 78, 28], [462, 520, 120, 78, 22], [612, 566, 124, 74, -10]];
    for (const [x, y, a, b, g] of carne) {
      let v = P(mancha(R, 0, 0, a, b, 0.09, 11), 'url(#filete)');
      for (let j = -2; j <= 2; j++) v += L(`M${-a * 0.6} ${j * 21 + entre(R, -4, 4)}C${-a * 0.2} ${j * 21 - 9} ${a * 0.2} ${j * 21 + 9} ${a * 0.62} ${j * 21 + entre(R, -5, 5)}`, '#6d3b1b', 2.4, 'opacity=".2"');
      v += P(mancha(azar(Math.round(x)), 0, 0, a * 0.98, b * 0.98, 0.09, 11), '#fff', 'filter="url(#ts)" opacity=".6"');
      t += G(v, `${en(x, y, g)} filter="url(#carne)"`) + L(`M${x - a * 0.5} ${y - b * 0.36}q${n1(a * 0.3)} ${n1(-b * 0.22)} ${n1(a * 0.62)} ${n1(-b * 0.12)}`, '#ffe3c0', 7, 'opacity=".3" filter="url(#d4)"');
    }
    const seta = (x, y, g, k) => G(P('M-7 8C-8 24-10 38-6 46C-2 51 5 51 8 46C11 38 8 24 7 8Z', '#f6e4bd') + P('M-33 10C-34-14-18-29 0-29C18-29 34-14 33 10C22 18-22 18-33 10Z', '#dfb06a') + L('M-27 9C-14 14 14 14 27 9', '#f0dbb0', 4), `${en(x, y, g, k)} filter="url(#v2)"`);
    const sombrero = (x, y, k) => G(C(0, 0, 27, '#dfb06a') + C(-1, -1, 9, '#b98448', 'opacity=".55"'), `${en(x, y, 0, k)} filter="url(#v2)"`);
    for (const [x, y, g, k] of [[560, 292, -30, 0.95], [700, 404, 40, 1], [520, 446, 160, 0.95], [676, 526, -70, 0.9], [840, 432, 20, 0.9], [382, 288, 60, 0.85], [560, 640, 100, 0.9], [362, 478, -20, 0.9]]) t += seta(x, y, g, k);
    for (const [x, y, k] of [[548, 210, 0.9], [728, 272, 0.95], [636, 456, 1], [450, 330, 0.95], [826, 540, 0.85], [534, 590, 0.95], [690, 628, 0.85], [424, 596, 0.8], [782, 218, 0.8]]) t += sombrero(x, y, k);
    t += hojitas(R, enCirculo(600, 400, 262), 58);
    return t + laurel(104, 640, 58, 0.95) + almendra(196, 716, 40, 1.05) + almendra(1108, 118, -30, 1.1) + almendra(1046, 74, 60, 0.95) + perejil(1112, 664, 24, 1.05);
  },

  'pollastre-amb-prunes-i-pinyons'() {
    const R = azar(67);
    let t = `<defs>${cir('jugo', 0.38, 0.32, 0.8, [0, '#b4601f'], [0.65, '#8d3f10'], [1, '#5c2408'])}${cir('piel', 0.36, 0.3, 0.85, [0, '#ffcf7d'], [0.45, '#eb9c42'], [1, '#b65a17'])}${tostado('tp', '#8f3c0c', 0.012, 0.53, 3.4, 8)}${volumen('pollo', { blur: 17, alto: 24, brillo: 0.62, exp: 22, ruido: 0.07, frec: 0.05, ambiente: 0.4, sombra: [8, 12, 9, 0.55] })}${volumen('caldo', { blur: 5, alto: 7, brillo: 0.7, exp: 30, ruido: 0.5, frec: 0.012, sombra: [0, 0, 1, 0] })}${volumen('pasa', { blur: 6, alto: 8, brillo: 0.75, exp: 20, ruido: 0.6, frec: 0.05, sombra: [4, 7, 5, 0.42] })}</defs>` + mesa('#f0c2d2', '#d98ea9') + cazuela(338);
    t += G(C(600, 400, 300, 'url(#jugo)'), 'filter="url(#caldo)"');
    const trozo = (d, x, y, g, hueso = '') => G(hueso + P(d, 'url(#piel)') + P(d, '#fff', 'filter="url(#tp)" opacity=".62"'), `${en(x, y, g)} filter="url(#pollo)"`);
    const muslo = 'M-92-6C-94-58-46-86 4-80C44-76 72-46 112-30C134-22 146-14 146-2C146 12 130 20 108 26C70 38 46 74 0 78C-50 82-90 44-92-6Z';
    const hueso = P('M128-15C146-20 170-22 178-14C184-8 180-3 176 0C182 4 182 12 174 16C162 20 144 14 128 12Z', '#f6e7cf');
    const contra = (s) => mancha(azar(s), 0, 0, 112, 88, 0.09, 11);
    t += trozo(contra(5), 712, 226, 18) + trozo(contra(9), 402, 452, 70) + trozo(contra(12), 742, 566, -20) + trozo(muslo, 486, 268, -152, hueso) + trozo(muslo, 760, 398, -12, hueso) + trozo(muslo, 566, 548, 118, hueso);
    const ciruela = (x, y, g, k) => G(P(mancha(R, 0, 0, 40, 30, 0.1, 9), '#3a1c28') + L('M-24-6C-8-14 8 2 24-6M-20 9C-6 3 8 14 22 7', '#190910', 3, 'opacity=".7"'), `${en(x, y, g, k)} filter="url(#pasa)"`);
    for (const [x, y, g, k] of [[596, 300, 20, 1.05], [610, 408, 80, 1.1], [498, 386, -30, 1.05], [446, 566, 30, 1.05], [664, 492, -50, 1.05], [566, 186, 60, 1], [842, 288, 20, 1], [634, 650, 10, 1], [352, 336, -20, 0.95]]) t += ciruela(x, y, g, k);
    for (let i = 0; i < 42; i++) { const [x, y] = enCirculo(600, 400, 262)(R); t += pinon(x, y, entre(R, 0, 360), entre(R, 0.95, 1.2)); }
    return t + canela(134, 676, -28, 0.95) + canela(150, 722, -18, 0.85) + pinon(1040, 78, 40, 1.8) + pinon(1100, 120, 120, 1.8) + pinon(1062, 146, 200, 1.7) + ciruela(1130, 690, 20, 1.35) + ciruela(1070, 738, -30, 1.15);
  },

  'bacalla-a-la-llauna'() {
    const R = azar(79);
    let t = `<defs>${lin('metal', 0, 0, 1, 1, [0, '#f2f4f5'], [0.35, '#c3c8cc'], [0.6, '#e5e8ea'], [1, '#8d949a'])}${lin('metal2', 0, 0, 1, 1, [0, '#8f979c'], [0.5, '#b9bfc3'], [1, '#d9dddf'])}${cir('aceite', 0.4, 0.34, 0.85, [0, '#e88a35'], [0.6, '#cf5a1e'], [1, '#a63a12'])}${lin('lomo', 0, 0, 1, 1, [0, '#fffaf0'], [0.6, '#fbeed6'], [1, '#ecd2a4'])}${tostado('tl', '#e2a040', 0.011, 0.48, 3, 4)}${tostado('tl2', '#cf4a1a', 0.012, 0.55, 5, 17)}${volumen('pez', { blur: 15, alto: 19, brillo: 0.3, ruido: 0.05, frec: 0.03, ambiente: 0.5, sombra: [7, 12, 9, 0.5] })}${volumen('liq', { blur: 6, alto: 5, brillo: 0.6, ruido: 0.4, frec: 0.016, sombra: [0, 0, 1, 0] })}</defs>` + mesa('#f0c2d2', '#d98ea9');
    t += '<rect x="124" y="112" width="984" height="622" rx="80" fill="#3a1420" opacity=".34" filter="url(#d12)"/>';
    t += G('<path d="M62 340h70v132H62C44 472 34 456 34 438v-64c0-20 10-34 28-34ZM1138 340h-70v132h70c18 0 28-16 28-34v-64c0-20-10-34-28-34Z" fill="url(#metal)"/>', 'filter="url(#v3)"') + G('<rect x="104" y="86" width="992" height="628" rx="78" fill="url(#metal)"/>', 'filter="url(#v3)"') + '<rect x="138" y="120" width="924" height="560" rx="56" fill="url(#metal2)"/><rect x="138" y="120" width="924" height="560" rx="56" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/>';
    t += G(P(mancha(R, 600, 402, 438, 258, 0.035, 22), 'url(#aceite)'), 'filter="url(#liq)"');
    const alubia = (x, y, g, k) => G(P('M-24-2C-24-16-10-19 0-14C10-19 25-15 25 0C25 15 10 20-1 18C-14 18-24 12-24-2Z', '#fbf3e2') + L('M-7-9C-3-5 3-5 7-9', '#d8c4a0', 2.6), `${en(x, y, g, k)} filter="url(#v2)"`);
    for (let i = 0; i < 74; i++) { const [x, y] = enCaja(192, 168, 1008, 634)(R); t += alubia(x, y, entre(R, 0, 360), entre(R, 0.85, 1.05)); }
    const lomos = [[318, 266, 232, 168, -5], [600, 254, 236, 170, 4], [884, 268, 230, 168, -3], [316, 536, 230, 166, 5], [602, 548, 238, 170, -4], [886, 534, 232, 168, 3]];
    for (const [x, y, w, h, g] of lomos) {
      const d = bloque(R, 0, 0, w, h, 0.07);
      let v = P(d, 'url(#lomo)') + P(d, '#fff', 'filter="url(#tl)" opacity=".75"') + P(d, '#fff', 'filter="url(#tl2)" opacity=".62"');
      for (let j = -2; j <= 2; j++) v += L(`M${j * 41 - 10} ${-h * 0.4}C${j * 41 + 17} ${-h * 0.14} ${j * 41 + 17} ${h * 0.14} ${j * 41 - 8} ${h * 0.4}`, '#cda05f', 4, 'opacity=".5"');
      t += G(v, `${en(x, y, g)} filter="url(#pez)"`);
      for (let j = 0; j < 4; j++) t += lamina(x + entre(R, -76, 76), y + entre(R, -46, 46), entre(R, 0, 360), 1.05);
    }
    return t + hojitas(R, enCaja(210, 176, 990, 626), 130) + perejil(70, 706, -34, 0.92) + ajo(1144, 82, 40, 0.98);
  },

  'flan-de-turron'() {
    const R = azar(83);
    let t = `<defs>${lin('flan', 0, 0, 1, 0, [0, '#c98f49'], [0.18, '#ecc384'], [0.42, '#fbe3b4'], [0.7, '#ecc384'], [1, '#a8692a'])}${lin('flanv', 0, 0, 0, 1, [0, '#8a3e0e', 0.55], [0.22, '#c67b2e', 0.16], [0.7, '#c67b2e', 0], [1, '#6e3310', 0.45])}${cir('car', 0.38, 0.3, 0.85, [0, '#c9661a'], [0.5, '#96400c'], [1, '#5e2206'])}${cir('car2', 0.4, 0.3, 0.8, [0, '#d8782a', 0.92], [0.6, '#a24a0f', 0.94], [1, '#6e2c08', 0.96])}${lin('pl', 0, 0, 0.3, 1, [0, '#ffffff'], [0.7, '#f6f1ed'], [1, '#d8cfc8'])}${tostado('poro', '#b77a34', 0.05, 0.6, 6, 5)}${volumen('cara', { blur: 7, alto: 8, brillo: 0.95, exp: 34, sombra: [2, 4, 4, 0.3] })}${lin('tur', 0, 0, 0, 1, [0, '#e9c78d'], [1, '#c89549'])}</defs>` + mesa('#f9dbe5', '#eba9c0');
    // plato
    t += E(612, 612, 430, 168, '#3a1420', 'opacity=".3" filter="url(#d12)"') + G(E(600, 578, 432, 176, 'url(#pl)'), 'filter="url(#v3)"') + E(600, 574, 330, 124, '#f1ebe6', 'stroke="#ded5ce" stroke-width="2.5"') + E(601, 578, 330, 124, 'none', 'stroke="#fff" stroke-width="4" opacity=".9"');
    // caramelo en el plato
    t += G(P(mancha(R, 600, 590, 300, 96, 0.05, 16), 'url(#car2)'), 'filter="url(#cara)"') + L('M356 566C420 530 500 520 560 520', '#ffd9a6', 8, 'opacity=".55" filter="url(#d4)"');
    // flan
    const lado = 'M452 268C446 372 416 480 396 556C398 624 802 624 804 556C784 480 754 372 748 268Z';
    t += E(622, 602, 214, 62, '#3b1404', 'opacity=".42" filter="url(#d12)"') + P(lado, 'url(#flan)') + P(lado, '#fff', 'filter="url(#poro)" opacity=".28"') + P(lado, 'url(#flanv)');
    // caramelo por encima, con gotas
    const chorro = 'M450 262C452 206 748 206 750 262C753 300 752 330 744 352C738 372 722 368 720 348C718 326 708 322 702 344C696 376 690 420 676 424C660 428 660 380 654 350C650 332 636 334 632 352C626 392 622 474 604 478C586 480 588 402 582 356C578 336 564 336 560 354C556 380 552 404 538 404C522 404 524 366 518 344C514 330 500 332 498 346C494 372 474 372 466 350C456 326 448 300 450 262Z';
    t += G(P(chorro, 'url(#car)'), 'filter="url(#cara)"') + E(600, 262, 149, 50, '#b3561a') + E(600, 260, 141, 44, 'url(#car)') + E(560, 248, 74, 15, '#ffe2bd', 'opacity=".5" filter="url(#d4)"') + L('M470 300C468 340 462 390 450 440', '#fff3da', 13, 'opacity=".4" filter="url(#d4)"');
    // almendra picada
    const pica = (x, y, k) => G(P(mancha(R, 0, 0, 12, 8, 0.3, 7), elige(R, ['#fbeccb', '#f2d9a6', '#e3bd7c'])), `${en(x, y, entre(R, 0, 180), k)} filter="url(#v1)"`);
    for (const [x, y] of [[560, 256], [590, 268], [622, 252], [650, 266], [604, 244], [636, 280], [574, 280]]) t += pica(x, y, 1.15);
    for (let i = 0; i < 22; i++) { const a = rad(entre(R, 10, 170)), q = entre(R, 1.12, 1.36); t += pica(600 + Math.cos(a) * 214 * q, 590 + Math.sin(a) * 66 * q, entre(R, 0.9, 1.25)); }
    // turrón blando detrás
    const taco = (x, y, g, k) => { let v = P('M-92-34L72-50L104-26L-58-6Z', '#f0d5a3') + P('M-58-6L104-26V28L-58 50Z', 'url(#tur)') + P('M-92-34L-58-6V50L-92 18Z', '#b98242'); for (let i = 0; i < 26; i++) v += P(mancha(R, entre(R, -46, 94), entre(R, -4, 26), entre(R, 3, 8), entre(R, 2, 5), 0.3, 7), elige(R, ['#fff0cf', '#a86f31', '#f7e0b0']), 'opacity=".85"'); return G(v, `${en(x, y, g, k)} filter="url(#v2)"`); };
    t += taco(982, 276, 4, 1.15) + taco(1066, 372, -6, 0.95);
    return t + almendraPelada(176, 300, 40, 1.35) + almendraPelada(238, 356, -30, 1.25) + almendra(140, 384, 100, 1.2) + almendraPelada(910, 392, 70, 1.05);
  },

  'tortell-de-reis'() {
    const R = azar(97);
    let t = `<defs>${cir('miga', 0.5, 0.5, 0.5, [0, '#b86a24'], [0.3, '#c67a2c'], [0.48, '#e9a94f'], [0.72, '#efb35a'], [0.9, '#d98b37'], [1, '#b5651f'])}${tostado('tt', '#9a4a10', 0.008, 0.5, 2.4, 11)}${volumen('bollo', { blur: 34, alto: 46, brillo: 0.42, exp: 14, ruido: 0.02, frec: 0.03, ambiente: 0.5, sombra: [12, 20, 14, 0.42] })}${cir('cereza', 0.36, 0.3, 0.8, [0, '#f0484c'], [0.6, '#c81f2d'], [1, '#7f0d1c'])}${volumen('gel', { blur: 5, alto: 8, brillo: 1, exp: 30, sombra: [3, 6, 4, 0.4] })}</defs>` + mesa('#f9dbe5', '#eba9c0') + plato(362);
    const anillo = (() => { const f = (r, ir, s) => mancha(azar(s), 600, 400, r, r, ir, 22); return `${f(300, 0.012, 3)}${f(92, 0.03, 8)}`; })();
    t += G(P(anillo, 'url(#miga)', 'fill-rule="evenodd"') + P(anillo, '#fff', 'fill-rule="evenodd" filter="url(#tt)" opacity=".5"'), 'filter="url(#bollo)"');
    const sobre = (g, r) => [600 + Math.cos(rad(g)) * r, 400 + Math.sin(rad(g)) * r];
    // azúcar
    let az = '';
    for (let i = 0; i < 270; i++) { const g = entre(R, 0, 360), r = 198 + (R() + R() - 1) * 86, [x, y] = sobre(g, r); az += P(mancha(R, x, y, entre(R, 3, 8.5), entre(R, 2.6, 6.5), 0.3, 6, entre(R, 0, 90)), elige(R, ['#ffffff', '#fffaf2', '#f6eee6'])); }
    t += G(az, 'filter="url(#v1)"');
    const tira = (g, r, c1, c2, giro) => { const [x, y] = sobre(g, r); return G(`<path d="M-50 12C-30-16 30-16 50 12C52 22 40 26 34 20C18 4-18 4-34 20C-40 26-52 22-50 12Z" fill="${c1}"/>` + L('M-40 9C-22-8 22-8 40 9', c2, 3.4, 'opacity=".7"'), `${en(x, y, g + 90 + giro, 1.12)} filter="url(#gel)"`); };
    const guinda = (g, r, k = 1) => { const [x, y] = sobre(g, r); return G(C(0, 0, 28, 'url(#cereza)'), `${en(x, y, 0, k)} filter="url(#gel)"`); };
    const gajo = (g, r) => { const [x, y] = sobre(g, r); let v = '<path d="M-54 0A54 54 0 0 1 54 0Z" fill="#e8821c"/><path d="M-45-3A45 45 0 0 1 45-3Z" fill="#ffc466"/><path d="M-40-5A40 40 0 0 1 40-5Z" fill="#f79a2e"/>'; for (const a of [-150, -120, -90, -60, -30]) v += L(`M0-5L${n1(Math.cos(rad(a)) * 40)} ${n1(Math.sin(rad(a)) * 40 - 3)}`, '#ffd894', 3.4); return G(v, `${en(x, y, g + 90, 1.02)} filter="url(#gel)"`); };
    for (let i = 0; i < 6; i++) {
      const g = i * 60 - 90;
      t += gajo(g, 214) + guinda(g, 150, 0.8) + tira(g + 21, 236, '#6fae2e', '#c6ea8a', 6) + guinda(g + 30, 186, 0.98) + tira(g + 39, 236, '#e9611f', '#ffc08a', -6);
    }
    let fino = '';
    for (let i = 0; i < 160; i++) { const [x, y] = sobre(entre(R, 0, 360), entre(R, 330, 352)); fino += C(x, y, entre(R, 1.4, 3), '#fff'); }
    // coronita de papel
    const corona = G('<path d="M-52 34L-60-26L-31 4L0-44L31 4L60-26L52 34C30 44-30 44-52 34Z" fill="#f4c63a"/><path d="M-52 34C-30 44 30 44 52 34L50 20C28 30-28 30-50 20Z" fill="#d99a16"/>' + C(-60, -28, 6, '#f9dc74') + C(0, -47, 7, '#f9dc74') + C(60, -28, 6, '#f9dc74') + C(0, 27, 5, '#c5366f') + C(-26, 25, 4, '#92b558') + C(26, 25, 4, '#92b558'), `${en(600, 402, -6, 0.98)} filter="url(#v2)"`);
    return t + G(fino, 'filter="url(#v1)"') + corona + rodaja(104, 676, 82, '#e98a1c', '#f9a93c', 10) + almendraPelada(1080, 100, 30, 1.4) + almendraPelada(1140, 156, 110, 1.3) + almendraPelada(1022, 70, 80, 1.2);
  }
};

fs.mkdirSync(CARPETA, { recursive: true });
for (const [plato, dibuja] of Object.entries(DIBUJOS)) {
  fs.writeFileSync(path.join(CARPETA, `${plato}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800"><defs>${COMUN}</defs>${dibuja()}</svg>\n`);
}
console.log(`✓ ${Object.keys(DIBUJOS).length} dibujos`);
