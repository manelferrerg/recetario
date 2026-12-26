// Genera la web a partir de los datos. Uso: node herramientas/construir.mjs
// No necesita instalar nada. Si encuentra un error en los datos, no escribe nada y lo explica.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { esc, norm, DIFICULTAD, ESTADO, textoTemporada, fechaLarga, fila } from '../diseno/comun.js';
import { linea, ponerCantidades, tiempo, comprasDe, sumarCompras, lineaCompra, calcular, MARCA } from '../diseno/cantidades.js';
import { icono as ic, laminaDeIconos, nombres as iconosQueHay } from './iconos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ruta = (...p) => path.join(RAIZ, ...p);
const leer = (p) => fs.readFileSync(ruta(p), 'utf8');
const json = (p) => { try { return JSON.parse(leer(p)); } catch (e) { console.error(`✗ ${p}: ${e.message}`); process.exit(1); } };

const sitio = json('datos/sitio.json');
const categorias = json('datos/categorias.json');
const alergenos = json('datos/alergenos.json');
const { secciones, productos } = json('datos/compra.json');
const consejos = json('datos/consejos.json');
const novedades = json('datos/novedades.json');
const recetas = fs.readdirSync(ruta('datos/recetas')).filter((f) => f.endsWith('.json')).sort().map((f) => ({ archivo: f, ...json(`datos/recetas/${f}`) }));

// Una cifra y su unidad no se separan al cambiar de línea.
const junto = (t) => t.replace(/(\d) (?=(°C|g|kg|ml|l|cm|mm|h|min|%|litros?|minutos?|segundos?|horas?|días?|mes|meses|años?|personas?|raciones|cucharad(?:it)?as?|vasos?)(?![\wáéíóúñ]))/g, '$1\u00a0').replace(/([−-]\d+) °C/g, '$1\u00a0°C');
const juntar = (x) => (typeof x === 'string' ? junto(x) : Array.isArray(x) ? x.map(juntar) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, juntar(y)])) : x);
for (const r of recetas) for (const k of ['resumen', 'antelacion', 'precauciones', 'herramientas', 'horno', 'alEscalar', 'pasos', 'arreglos', 'bebida', 'consejos', 'variantes', 'conservacion', 'sinContrastar']) if (r[k] !== undefined) r[k] = juntar(r[k]);
for (const r of recetas) { r.raciones.nota &&= junto(r.raciones.nota); for (const k of ['noConviene', 'cambios']) if (r.alergenos?.[k]) r.alergenos[k] = juntar(r.alergenos[k]); }
for (const c of consejos) c.texto = junto(c.texto);

const BASE = sitio.base;
const URLB = sitio.direccion;
const errores = [], avisos = [];

/* ---- Comprobaciones ---- */
const idsAl = new Set(alergenos.map((a) => a.id));
const nomAl = Object.fromEntries(alergenos.map((a) => [a.id, a.nombre]));
const catDe = Object.fromEntries(categorias.map((c) => [c.id, c]));
for (const c of categorias) for (const x of [c, ...c.sub]) if (!iconosQueHay.includes(x.icono)) errores.push(`Categorías: no existe el icono «${x.icono}»`);
for (const [k, p] of Object.entries(productos)) {
  if (!secciones.some((s) => s.id === p.seccion)) errores.push(`compra.json · ${k}: sección desconocida`);
  if (!['g', 'ml', 'ud'].includes(p.unidad) || !(p.venta?.tam > 0)) errores.push(`compra.json · ${k}: falta la unidad o el tamaño de venta`);
  for (const a of [...(p.lleva || []), ...(p.mirar || [])]) if (!idsAl.has(a)) errores.push(`compra.json · ${k}: alérgeno desconocido «${a}»`);
}
const vistos = new Set();
for (const r of recetas) {
  const mal = (t) => errores.push(`${r.archivo}: ${t}`), ojo = (t) => avisos.push(`${r.archivo}: ${t}`);
  if (r.archivo !== `${r.slug}.json`) mal('el archivo tiene que llamarse como el campo «slug»');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug || '')) mal('el «slug» solo puede llevar minúsculas, números y guiones');
  if (vistos.has(norm(r.nombre))) mal('ya hay otra receta con ese nombre'); vistos.add(norm(r.nombre));
  if (!catDe[r.categoria]?.sub.some((s) => s.id === r.subcategoria)) { mal('categoría o subcategoría desconocida'); continue; }
  for (const k of ['nombre', 'resumen', 'principal', 'imagen', 'raciones', 'tiempo', 'temporada', 'alergenos', 'precauciones', 'herramientas', 'partes', 'alEscalar', 'pasos', 'arreglos', 'bebida', 'conservacion', 'alta', 'revisada']) if (r[k] === undefined) mal(`falta «${k}»`);
  if (!DIFICULTAD[r.dificultad]) mal('dificultad: facil, media o dificil');
  if (!ESTADO[r.estado]) mal('estado: probada o por-probar');
  if (r.tiempo.total < r.tiempo.trabajo) mal('el tiempo total no puede ser menor que el de trabajo');
  if (!r.bebida?.con || !r.bebida?.sin) mal('la bebida lleva siempre una opción sin alcohol');
  if (!r.imagen?.alt) mal('la imagen necesita su descripción');
  if (r.conservacion?.neveraDias === undefined || r.conservacion?.congeladorMeses === undefined) mal('faltan los días de nevera o los meses de congelador');
  for (const s of ['', '-mini']) if (!fs.existsSync(ruta(`imagenes/${r.slug}${s}.jpg`))) mal(`falta la imagen imagenes/${r.slug}${s}.jpg`);
  if (/apt[oa]s? para al[eé]rgic/i.test(JSON.stringify(r))) mal('no se escribe nunca «apto para alérgicos»');
  if (/[Hh]orne|al horno/.test(r.pasos.map((p) => p.texto).join(' ')) && !r.horno) mal('usa el horno: falta «horno», diciendo si es con ventilador');

  r.ings = r.partes.flatMap((p) => p.ingredientes);
  r.por = Object.fromEntries(r.ings.map((i) => [i.id, i]));
  if (Object.keys(r.por).length !== r.ings.length) mal('hay dos ingredientes con el mismo «id»');
  for (const i of r.ings) {
    if (!(i.cantidad > 0) || !['g', 'ml', 'ud'].includes(i.unidad)) mal(`${i.id}: cantidad o unidad`);
    if (i.unidad === 'ud' ? !(i.uno && i.varios) : !i.nombre) mal(`${i.id}: falta el nombre`);
  }
  // Cada paso repite la cantidad que usa, y entre todos suman el total.
  const uso = {};
  for (const p of r.pasos) {
    for (const m of p.texto.matchAll(MARCA)) {
      if (m[1]) continue;
      if (!r.por[m[2]]) { mal(`el paso «${p.titulo}» usa {${m[2]}}, que no está en los ingredientes`); continue; }
      if (m[4] === 'n') continue;
      const [a, b] = (m[3] || '1').split('/').map(Number);
      uso[m[2]] = (uso[m[2]] || 0) + (b ? a / b : a);
    }
  }
  for (const i of r.ings) if (Math.abs((uso[i.id] || 0) - 1) > 0.011 && !i.opcional) ojo(`${i.id}: los pasos usan ${Math.round((uso[i.id] || 0) * 100)} % de la cantidad`);
  try { r.compras = comprasDe(r.ings, 1, productos); } catch (e) { mal(e.message); continue; }

  // Alérgenos: lo que llevan los productos tiene que estar en la ficha.
  const lleva = new Set(r.alergenos.lleva.map((a) => a.id)), trazas = new Set(r.alergenos.trazas.map((a) => a.id));
  for (const a of [...lleva, ...trazas]) if (!idsAl.has(a)) mal(`alérgeno desconocido «${a}»`);
  for (const a of lleva) if (trazas.has(a)) mal(`«${a}» está a la vez en «lleva» y en «trazas»`);
  if (!r.alergenos.otras?.length) ojo('no hay «otras alergias»: revisa fruta, legumbres, setas y frutos secos');
  let gluten = 'no', lactosa = 'no';
  for (const [k] of r.compras) {
    const p = productos[k];
    for (const a of p.lleva || []) if (!lleva.has(a)) mal(`${k} lleva ${a} y la ficha no lo dice`);
    for (const a of p.mirar || []) if (!lleva.has(a) && !trazas.has(a)) mal(`${k} puede llevar ${a}: falta en «trazas»`);
    if (p.gluten === 'si') gluten = 'si'; else if (p.gluten === 'mira' && gluten === 'no') gluten = 'mira';
    if (p.lactosa === 'si') lactosa = 'si'; else if (p.lactosa === 'mira' && lactosa === 'no') lactosa = 'mira';
  }
  if (r.sinGluten && gluten === 'si') mal('no puede ser «sin gluten»');
  if (r.sinLactosa && lactosa === 'si') mal('no puede ser «sin lactosa»');
  for (const b of r.basicos || []) if (!recetas.some((x) => x.slug === b && x.categoria === 'basicos')) mal(`enlaza el básico «${b}», que no existe`);
}
if (new Set(consejos.map((c) => c.id)).size !== consejos.length) errores.push('consejos.json: hay dos consejos con el mismo «id»');
for (const n of novedades.novedades) for (const s of n.recetas || []) if (!recetas.some((r) => r.slug === s)) avisos.push(`novedades.json: ya no existe «${s}»`);

if (errores.length) { console.error(`✗ ${errores.length} errores. No se ha escrito nada.\n- ${errores.join('\n- ')}`); process.exit(1); }

/* ---- Versión: cambia si cambia cualquier cosa ---- */
const huella = crypto.createHash('sha256');
const recorrer = (d) => fs.readdirSync(ruta(d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((f) => (f.isDirectory() ? recorrer(`${d}/${f.name}`) : huella.update(`${d}/${f.name}`).update(fs.readFileSync(ruta(d, f.name)))));
['datos', 'diseno', 'imagenes', 'iconos', 'herramientas'].forEach(recorrer);
const VERSION = `${novedades.revision}-${huella.digest('hex').slice(0, 8)}`;
const v = `?v=${VERSION}`;

/* ---- Trozos de página ---- */
const lang = (r) => (r.idioma ? ` lang="${r.idioma}"` : '');
const abs = (p) => URLB + p;

const cabeza = ({ titulo, descripcion, url, imagen, extra = '', datos = [], nota = '', indexar = true }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titulo)}</title>
${nota}<meta name="description" content="${esc(descripcion)}">
${indexar ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#ffffff">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0f10">
<meta name="apple-mobile-web-app-title" content="${sitio.nombre}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="format-detection" content="telephone=no">
<link rel="manifest" href="${BASE}manifest.webmanifest">
<link rel="icon" href="${BASE}iconos/icono.svg" type="image/svg+xml">
<link rel="apple-touch-icon" sizes="180x180" href="${BASE}iconos/icono-180.png">
<link rel="preload" href="${BASE}web/fuentes/titulos.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${BASE}web/fuentes/texto.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${BASE}web/estilo.css${v}">
<script defer src="${BASE}web/indice.js${v}"></script>
<script defer src="${BASE}web/recetario.js${v}"></script>
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="${sitio.nombre}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(descripcion)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${imagen}">
${extra}${datos.map((d) => `<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
`;

const pie = () => `<footer class="pie"><p>Última revisión: <b>${fechaLarga(novedades.revision)}</b> · ${recetas.length} recetas · ${consejos.length} consejos</p><p>Los avisos de alérgenos y las temperaturas orientan, pero no sustituyen a la etiqueta de cada producto ni al consejo médico.</p></footer>
<noscript><p class="pie">Para ajustar raciones, buscar y usar la lista de la compra hace falta JavaScript. Las recetas se leen igual.</p></noscript>
${laminaDeIconos()}
</body>
</html>
`;

const caja = (clase, titulo, icn, cuerpo) => `<div class="caja ${clase}"><h3 class="tit">${icn ? ic(icn) : ''}${titulo}</h3>${cuerpo}</div>`;
const seccion = (id, icn, titulo, cuerpo) => `<section class="f-sec" id="${id}"><h2>${ic(icn)}${titulo}</h2>${cuerpo}</section>\n`;

const mandoRaciones = (r) => `<div class="raciones" role="group" aria-label="Raciones"><button type="button" class="paso" data-h="menos" aria-label="Una menos">${ic('menos')}</button><output aria-live="polite"><b>${r.raciones.base}</b>${esc(r.raciones.unidad)}</output><button type="button" class="paso" data-h="mas" aria-label="Una más">${ic('mas')}</button>${r.raciones.nota ? `<small>La receta está pensada para ${r.raciones.base} ${esc(r.raciones.unidad)}: ${esc(r.raciones.nota)}.</small>` : ''}</div>`;

const parteIngredientes = (p) => `<div class="ings-parte">${p.titulo ? `<h3>${esc(p.titulo)}</h3>` : ''}<ul class="ings">${p.ingredientes.map((i) => {
  const l = linea(i, 1);
  return `<li data-i="${i.id}"><span class="q">${l.q}</span><span><span class="nom">${esc(l.nombre + (l.nota ? `, ${l.nota}` : ''))}</span>${i.opcional ? ' <em>opcional</em>' : ''}${l.casera ? `<small>(${esc(l.casera)})</small>` : ''}${i.ajuste === 'prueba' ? '<span class="prueba" hidden>Empieza con menos y prueba: no crece en proporción.</span>' : ''}${i.batido ? '<span class="batido" hidden></span>' : ''}</span></li>`;
}).join('')}</ul></div>`;

const unidad1 = (u) => ({ personas: 'persona', raciones: 'ración', flanes: 'flan' })[u] || u.replace(/s$/, '');

function ficha(r, { enPagina = false } = {}) {
  const cat = catDe[r.categoria], sub = cat.sub.find((s) => s.id === r.subcategoria), al = r.alergenos;
  const paso = (t) => ponerCantidades(esc(t), r.por, 1, r.raciones.base, (x, m) => (m.por ? `<b class="q" data-por="${m.por}">${x}</b>` : `<b class="q" data-t="${m.id}"${m.k ? ` data-k="${m.k}"` : ''}${m.modo ? ` data-m="${m.modo}"` : ''}>${esc(x)}</b>`));
  const compra = sumarCompras([r.compras]);
  const enlaces = [['avisos', 'Avisos'], ['compras', 'Compra'], ['herramientas', 'Herramientas'], ['ingredientes', 'Ingredientes'], ['preparacion', 'Preparación'], ['bebida', 'Bebida'], ['consejos', 'Consejos']];
  const usan = recetas.filter((x) => (x.basicos || []).includes(r.slug));
  const enlaceReceta = (x) => `<a href="${BASE}recetas/${x.slug}/" data-ficha="${x.slug}"${lang(x)}>${esc(x.nombre)}</a>`;
  const T = enPagina ? 'h1' : 'h2';
  const datos = {
    slug: r.slug, nombre: r.nombre, ...(r.idioma && { idioma: r.idioma }), base: r.raciones.base, unidad: r.raciones.unidad, unidad1: unidad1(r.raciones.unidad),
    ingredientes: r.ings.map(({ id, nombre, corto, uno, varios, cantidad, unidad, casera, caseraAprox, gramos, batido, nota, compra: c }) => ({ id, nombre, corto, uno, varios, cantidad, unidad, casera, caseraAprox, gramos, batido, nota, ...(c !== undefined && { compra: c }) }))
  };
  return `<article class="ficha" data-slug="${r.slug}" data-cat="${r.categoria}">
<figure class="f-img"><img src="${BASE}imagenes/${r.slug}.jpg" width="1200" height="800" alt="${esc(r.imagen.alt)}" decoding="async"></figure>
<p class="f-miga">${esc(cat.nombre)} · ${esc(sub.nombre)}</p>
<${T} class="f-tit tit"${lang(r)}>${esc(r.nombre)}</${T}>
<p class="f-res">${esc(r.resumen)}</p>
<ul class="f-datos">
<li>${ic('reloj')}<span>${tiempo(r.tiempo.total)}<small>en total${r.tiempo.previo ? ` + ${esc(r.tiempo.previo)}` : ''}</small></span></li>
<li>${ic('gorro')}<span>${tiempo(r.tiempo.trabajo)}<small>de trabajo</small></span></li>
<li>${ic('nivel')}<span>${DIFICULTAD[r.dificultad]}<small>dificultad</small></span></li>
<li>${ic('persona')}<span>${r.raciones.base} ${esc(r.raciones.unidad)}<small>receta de base</small></span></li>
<li>${ic(r.estado === 'probada' ? 'hecho' : 'cuchara')}<span>${ESTADO[r.estado]}<small>${r.estado === 'probada' ? 'ya la he cocinado' : 'aún no la he cocinado'}</small></span></li>
<li>${ic('temporada')}<span>${r.temporada.length ? textoTemporada(r.temporada).replace(/^d/, 'D') : 'Todo el año'}<small>${r.todoElAno && r.temporada.length ? 'mejor época' : 'temporada'}</small></span></li>
</ul>
<div class="f-hacer"><button type="button" class="btn pri" data-h="cocinar">${ic('gorro')}<span>Modo cocina</span></button><button type="button" class="btn fav" data-fav="${r.slug}" aria-pressed="false">${ic('corazon')}Favorita</button><button type="button" class="btn" data-h="compartir">${ic('compartir')}Compartir</button><button type="button" class="btn" data-h="imprimir">${ic('imprimir')}Imprimir o PDF</button><button type="button" class="btn" data-h="ir" data-a="ingredientes">${ic('persona')}Raciones</button></div>
<nav class="f-ir" aria-label="Partes de la receta">${enlaces.map(([a, t]) => `<button type="button" data-h="ir" data-a="${a}">${t}</button>`).join('')}</nav>
${seccion('avisos', 'aviso', 'Avisos', [
    r.antelacion?.length ? caja('', 'Con antelación', 'reloj', `<ul>${r.antelacion.map((a) => `<li><b>${esc(a.cuando)}.</b> ${esc(a.que)}</li>`).join('')}</ul>`) : '',
    caja('no fuerte', 'Alérgenos que lleva', 'aviso', `${al.lleva.length ? `<ul class="al-lista">${al.lleva.map((a) => `<li>${nomAl[a.id]}</li>`).join('')}</ul><ul>${al.lleva.map((a) => `<li><b>${nomAl[a.id]}:</b> ${esc(a.por)}.</li>`).join('')}</ul>` : '<p><b>Ninguno de los 14 de declaración obligatoria</b> en los ingredientes de base. Lee también los dos cuadros siguientes.</p>'}`),
    al.trazas.length ? caja('mid al-trazas', 'Posibles trazas: mira la etiqueta', 'buscar', `<ul>${al.trazas.map((a) => `<li><b>${nomAl[a.id]}</b>: ${esc(a.por)}.</li>`).join('')}</ul>`) : '',
    al.otras?.length ? caja('al-otras', 'Otras alergias frecuentes', 'hoja', `<ul>${al.otras.map((a) => `<li><b>${esc(a.que)}</b>: ${esc(a.por)}.</li>`).join('')}</ul>`) : '',
    al.noConviene?.length ? caja('', 'A quién no le conviene', 'persona', `<ul class="puntos">${al.noConviene.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`) : '',
    al.cambios?.length ? caja('ok', 'Qué se puede cambiar', 'hecho', `<ul>${al.cambios.map((c) => `<li><b>${esc(c.si)}.</b> ${esc(c.cambia)}${c.ojo ? `<span class="ojo"><b>Ojo:</b> ${esc(c.ojo)}</span>` : ''}</li>`).join('')}</ul>`) : '',
    caja('', 'Precauciones', 'termometro', `<ul>${r.precauciones.map((p) => `<li><b>${esc(p.titulo)}.</b> ${esc(p.texto)}</li>`).join('')}</ul>`)
  ].join(''))}${seccion('compras', 'cesta', 'Compras previas', `<div data-lista>${secciones.map((s) => { const l = compra.filter((x) => productos[x.p].seccion === s.id); return l.length ? `<div class="c-sec"><h3>${s.nombre}</h3><ul>${l.map((x) => { const t = lineaCompra(productos[x.p], x.u, x.c); return `<li class="c-lin"><label><span>${esc(t.texto)}${t.usas ? ` <small>(${t.usas})</small>` : ''}</span></label></li>`; }).join('')}</ul></div>` : ''; }).join('')}</div><div class="fila-boton"><button type="button" class="btn pri" data-h="a-la-lista">${ic('cesta')}<span>Añadir a la lista</span></button><a class="btn" data-h="mandar" href="https://wa.me/">${ic('mensaje')}Enviar por WhatsApp</a></div>`)}${seccion('herramientas', 'sarten', 'Herramientas de cocina', `<ul class="utensilios">${r.herramientas.map((h) => `<li><b>${esc(h.que)}</b>${h.siNo ? `<span>Si no tienes: ${esc(h.siNo)}.</span>` : ''}</li>`).join('')}</ul>`)}${seccion('ingredientes', 'zanahoria', 'Ingredientes', `${mandoRaciones(r)}<div class="caja mid escala" hidden><h3 class="tit">${ic('aviso')}Al cambiar las raciones</h3><ul>${[['Tiempo', r.alEscalar.tiempo], [r.raciones.molde ? 'Molde' : 'Cazuela o molde', r.alEscalar.molde], ['Sal, picante y especias', r.alEscalar.sabor]].filter(([, t]) => t).map(([k, t]) => `<li><b>${k}.</b> ${esc(t)}</li>`).join('')}</ul></div><p class="al-nota" style="margin:12px 2px 4px">Todo pesado en crudo. Un vaso son 200 ml; una cucharada, 15 ml; una cucharadita, 5 ml.</p>${r.partes.map(parteIngredientes).join('')}${(r.basicos || []).length ? caja('ok', 'Básicos que usa', 'cazo', `<ul>${r.basicos.map((b) => `<li>${enlaceReceta(recetas.find((x) => x.slug === b))}</li>`).join('')}</ul>`) : ''}${usan.length ? caja('ok', 'Lo usan', 'cazo', `<ul>${usan.map((x) => `<li>${enlaceReceta(x)}</li>`).join('')}</ul>`) : ''}`)}${seccion('preparacion', 'gorro', 'Preparación', `${r.horno ? `<div class="caja mid horno">${ic('llama')}<span>${esc(r.horno)}</span></div>` : ''}<ol class="pasos">${r.pasos.map((p) => `<li><h3>${esc(p.titulo)}</h3><p class="tx">${paso(p.texto)}</p>${p.punto ? `<p class="punto">${ic('hecho')}<span><b>En su punto:</b> ${esc(p.punto)}</span></p>` : ''}${p.cronos?.length ? `<div class="cronos-paso">${p.cronos.map((c) => `<button type="button" class="btn" data-crono="${c.min}" data-que="${esc(c.que)}">${ic('crono')}<span>${esc(c.que)}: ${tiempo(c.min)}</span></button>`).join('')}</div>` : ''}</li>`).join('')}</ol><div style="margin-top:14px">${caja('mid', 'Si sale mal', 'aviso', `<ul>${r.arreglos.map((a) => `<li><b>${esc(a.si)}.</b> ${esc(a.haz)}</li>`).join('')}</ul>`)}</div>`)}${seccion('bebida', 'copa', 'Bebida recomendada', `<div class="bebida">${caja('no', 'Con alcohol', '', `<p>${esc(r.bebida.con)}</p>`)}${caja('ok', 'Sin alcohol', '', `<p>${esc(r.bebida.sin)}</p>`)}</div>`)}${seccion('consejos', 'bombilla', 'Consejos, variantes y conservación', `${r.consejos?.length ? `<ul class="puntos">${r.consejos.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}${r.variantes?.length ? `<h3>Variantes</h3><dl class="dl">${r.variantes.map((x) => `<dt>${esc(x.nombre)}</dt><dd>${esc(x.texto)}</dd>`).join('')}</dl>` : ''}<h3>Conservación</h3><div class="dias"><div><b>${r.conservacion.neveraDias ? (r.conservacion.neveraDias === 1 ? '1 día' : `${r.conservacion.neveraDias} días`) : 'No'}</b><span>en la nevera</span></div><div><b>${r.conservacion.congeladorMeses ? (r.conservacion.congeladorMeses === 1 ? '1 mes' : `${r.conservacion.congeladorMeses} meses`) : 'No'}</b><span>en el congelador</span></div></div><p class="f-conserva">${esc(r.conservacion.texto)}</p>`)}<footer class="f-pie">${(r.sinContrastar || []).map((x) => `<p><b>Dato sin contrastar.</b> ${esc(x)}</p>`).join('')}<p>Receta revisada el ${fechaLarga(r.revisada)}.</p></footer>
<script type="application/json" class="f-json">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>
</article>`;
}

/* ---- Páginas ---- */
const enMin = (m) => `PT${m}M`;
const datosReceta = (r) => ({
  '@context': 'https://schema.org', '@type': 'Recipe', name: r.nombre, description: r.resumen.replace(/\u00a0/g, ' '), inLanguage: 'es',
  image: [abs(`imagenes/${r.slug}.jpg`)], author: { '@type': 'Organization', name: sitio.nombre, url: URLB },
  datePublished: r.alta, dateModified: r.revisada, recipeCategory: catDe[r.categoria].nombre, recipeCuisine: r.idioma === 'ca' ? 'Catalana' : 'Mediterránea',
  recipeYield: `${r.raciones.base} ${r.raciones.unidad}`, prepTime: enMin(r.tiempo.trabajo), cookTime: enMin(r.tiempo.total - r.tiempo.trabajo), totalTime: enMin(r.tiempo.total),
  keywords: [r.principal, catDe[r.categoria].sub.find((s) => s.id === r.subcategoria).nombre.toLowerCase(), 'receta casera'].join(', '),
  recipeIngredient: r.ings.map((i) => { const l = linea(i, 1); return `${l.q} ${l.nombre}${l.nota ? `, ${l.nota}` : ''}`.replace(/\u00a0/g, ' '); }),
  recipeInstructions: r.pasos.map((p) => ({ '@type': 'HowToStep', name: p.titulo, text: ponerCantidades(p.texto, r.por, 1, r.raciones.base).replace(/\u00a0/g, ' ') + (p.punto ? ` En su punto: ${p.punto.replace(/\u00a0/g, ' ')}` : '') }))
});
const migas = (r) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: sitio.nombre, item: URLB }, { '@type': 'ListItem', position: 2, name: r.nombre, item: abs(`recetas/${r.slug}/`) }] });

const salida = {};
for (const r of recetas) {
  salida[`recetas/${r.slug}/index.html`] = cabeza({
    titulo: `${r.nombre} · ${sitio.nombre}`, descripcion: r.resumen.replace(/\u00a0/g, ' '), url: abs(`recetas/${r.slug}/`), imagen: abs(`imagenes/${r.slug}.jpg`), datos: [datosReceta(r), migas(r)]
  }) + `<body>
<header class="top corta"><a class="marca" href="${BASE}"><img src="${BASE}iconos/icono-180.png" width="48" height="48" alt=""><span><span class="tit">${sitio.nombre}</span></span></a><div><a class="btn" href="${BASE}">${ic('atras')}Todas las recetas</a></div></header>
<main class="pagina">
${ficha(r, { enPagina: true })}
</main>
${pie()}`;
}

const resumenDe = (r) => ({
  slug: r.slug, nombre: r.nombre, ...(r.idioma && { idioma: r.idioma }), categoria: r.categoria, subcategoria: r.subcategoria, tiempo: r.tiempo.total, ...(r.tiempo.previo && { previo: r.tiempo.previo }), dificultad: r.dificultad, estado: r.estado,
  temporada: r.temporada, ...(r.todoElAno && { todoElAno: true }), ...(r.dias && { dias: r.dias }), vispera: !!r.vispera, sinGluten: !!r.sinGluten, sinLactosa: !!r.sinLactosa,
  lleva: r.alergenos.lleva.map((a) => a.id), trazas: r.alergenos.trazas.map((a) => a.id), base: r.raciones.base, alt: r.imagen.alt, alta: r.alta,
  compras: r.ings.filter((i) => i.compra !== null).map((i) => { const [[p, c, u]] = comprasDe([i], 1, productos); const [, b] = i.compra || [i.id, i.cantidad]; return [p, c, u, ...(i.unidad === 'ud' && u === 'ud' && b === i.cantidad ? [1] : [])]; }),
  opcionales: r.ings.filter((i) => i.opcional && i.compra !== null).map((i) => (i.compra || [i.id])[0]),
  busca: norm([r.nombre, r.resumen, r.principal, catDe[r.categoria].nombre, catDe[r.categoria].sub.find((s) => s.id === r.subcategoria).nombre, ...(r.otrosNombres || []), ...r.ings.map((i) => i.nombre || i.varios), ...(r.variantes || []).map((x) => x.nombre)].join(' ').replace(/\u00a0/g, ' '))
});
const resumenes = recetas.map(resumenDe).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
const usados = new Set(resumenes.flatMap((r) => r.compras.map((c) => c[0])));

const cuantas = (c, s) => resumenes.filter((r) => r.categoria === c && (!s || r.subcategoria === s)).length;
const menus = categorias.map((c) => `<section class="sec" data-cat="${c.id}"><h2><button type="button" class="pbtn" aria-expanded="false" aria-controls="m-${c.id}">${ic(c.icono)}<span class="nom">${c.nombre}</span><span class="n" aria-label="${cuantas(c.id)} recetas">${cuantas(c.id)}</span><span class="chev"></span></button></h2><div class="secb" id="m-${c.id}"><div class="secin">${c.sub.map((s) => {
  const rs = resumenes.filter((r) => r.categoria === c.id && r.subcategoria === s.id);
  return `<div class="grp"><h3 style="font:inherit"><button type="button" class="gname" aria-expanded="false" aria-controls="m-${c.id}-${s.id}">${ic(s.icono)}<span class="nom">${s.nombre}</span><span class="n" aria-label="${rs.length} recetas">${rs.length}</span><span class="chev"></span></button></h3><div class="gbody" id="m-${c.id}-${s.id}"><div class="gin">${rs.length ? `<ul class="filas">${rs.map((r) => fila(r, BASE, tiempo)).join('')}</ul>` : '<p class="vacio">Todavía no hay recetas aquí.</p>'}</div></div></div>`;
}).join('')}</div></div></section>`).join('\n');

const bancos = `<!--
  DÓNDE BUSCAR FOTOS PARA LAS RECETAS NUEVAS
  Bancos gratuitos que permiten usar la foto sin citar al autor. En la búsqueda, cambia NOMBRE-DEL-PLATO.
${sitio.bancosDeFotos.map((b) => `  - ${b.nombre}: ${b.web}\n    Buscar:   ${b.buscar}\n    Licencia: ${b.licencia}\n    Nota:     ${b.nota}`).join('\n')}
  Reglas: la foto tiene que ser de verdad ese plato y sin personas. Si no aparece, un dibujo propio.
  El origen de cada foto usada no se escribe aquí.
-->
`.replace(/--(?!>)(?!\n)/g, '- -').replace('<!- -', '<!--');

salida['index.html'] = cabeza({
  titulo: `${sitio.nombre} · ${sitio.lema}`, descripcion: sitio.descripcion, url: URLB, imagen: abs('iconos/icono-512.png'), nota: bancos,
  datos: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: sitio.nombre, url: URLB, description: sitio.descripcion, inLanguage: 'es' },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: resumenes.map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`recetas/${r.slug}/`) })) }]
}) + `<body>
<header class="top"><a class="marca" href="${BASE}"><img src="${BASE}iconos/icono-180.png" width="64" height="64" alt=""><span><h1 class="tit">${sitio.nombre}</h1><span class="fecha" id="fecha">${sitio.lema}</span></span></a>
<nav class="utiles" aria-label="Herramientas"><button type="button" class="btn" data-h="compra">${ic('cesta')}Compra<span class="cifra" id="n-compra"></span></button><button type="button" class="btn" data-h="tengo">${ic('casa')}Tengo en casa</button><button type="button" class="btn" data-h="favoritas">${ic('corazon')}Favoritas<span class="cifra" id="n-favoritas"></span></button><button type="button" class="btn" data-h="novedades">${ic('novedad')}Novedades</button></nav></header>
<main class="tablero">
<section class="ala izq" aria-label="Hoy"><div id="aviso-cocina"></div><div class="hoy" id="hoy"><p class="hoy-consejo">Preparando el plato de hoy…</p></div></section>
<div class="cuerpo-central" aria-hidden="true"></div>
<section class="ala der" aria-label="Recetas">
<form class="busca" role="search"><label class="busca-caja"><span class="solo-lector">Buscar</span>${ic('buscar')}<input type="search" id="q" placeholder="Buscar" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search"></label><button type="button" class="btn" data-h="filtros" aria-expanded="false" aria-controls="filtros">${ic('filtro')}Filtros<span class="cifra" id="n-filtros"></span></button></form>
<div class="filtros" id="filtros" hidden>
<select class="filtro" data-sel="tiempo" aria-label="Tiempo"><option value="">Tiempo</option><option value="30">Hasta 30 min</option><option value="60">Hasta 1 hora</option><option value="120">Hasta 2 horas</option></select>
<select class="filtro" data-sel="dificultad" aria-label="Dificultad"><option value="">Dificultad</option><option value="facil">Fácil</option><option value="media">Media</option><option value="dificil">Difícil</option></select>
<select class="filtro" data-sel="temporada" aria-label="Temporada"><option value="">Temporada</option><option value="ahora">De temporada ahora</option><option value="primavera">Primavera</option><option value="verano">Verano</option><option value="otono">Otoño</option><option value="invierno">Invierno</option></select>
<button type="button" class="filtro" data-filtro="gluten" aria-pressed="false">Sin gluten</button><button type="button" class="filtro" data-filtro="lactosa" aria-pressed="false">Sin lactosa</button><button type="button" class="filtro" data-filtro="vispera" aria-pressed="false">Se prepara la víspera</button>
<select class="filtro" data-sel="sin" aria-label="Ocultar lo que lleve un alérgeno"><option value="">Ocultar lo que lleve…</option>${alergenos.map((a) => `<option value="${a.id}">Ocultar: ${a.nombre.toLowerCase()}</option>`).join('')}</select>
<p class="filtro-nota" id="filtro-nota"></p></div>
<div id="resultados" hidden></div>
<div id="menus"><div class="botonera"><button type="button" class="btn" data-h="desplegar">${ic('desplegar')}Desplegar</button><button type="button" class="btn" data-h="plegar">${ic('plegar')}Plegar</button></div>
${menus}
</div></section>
</main>
${pie()}`;

const paginaSuelta = (titulo, texto) => cabeza({ titulo: `${titulo} · ${sitio.nombre}`, descripcion: sitio.descripcion, url: URLB, imagen: abs('iconos/icono-512.png'), indexar: false }) + `<body>
<header class="top corta"><a class="marca" href="${BASE}"><img src="${BASE}iconos/icono-180.png" width="48" height="48" alt=""><span><span class="tit">${sitio.nombre}</span></span></a></header>
<main class="pagina"><div class="ala izq" style="padding:26px 22px"><h1 class="tit" style="font-size:1.7rem">${titulo}</h1><p style="margin:10px 0 18px">${texto}</p><a class="btn pri" href="${BASE}">Ir al recetario</a></div></main>
${pie()}`;
salida['404.html'] = paginaSuelta('Esta página no existe', 'Puede que la receta haya cambiado de nombre. Búscala en el recetario.');
salida['sin-conexion.html'] = paginaSuelta('Sin conexión', 'Esta receta aún no la habías abierto en este móvil. Las que ya has visto sí se abren sin conexión.');

/* ---- Código, estilos y datos para el móvil ---- */
const js = ['comun.js', 'cantidades.js', 'hoy.js', 'app.js'].map((f) => leer(`diseno/${f}`).replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
salida['web/recetario.js'] = `// Generado por herramientas/construir.mjs. No lo edites: cambia los archivos de «diseno».\n(() => {\n'use strict';\n${js}\n})();\n`;
salida['web/estilo.css'] = `/* Generado. Edita diseno/estilo.css */\n${leer('diseno/estilo.css')}`;
salida['web/pdf.js'] = leer('diseno/pdf.js');
salida['web/indice.js'] = `window.RECETARIO=${JSON.stringify({
  nombre: sitio.nombre, version: VERSION, base: BASE, inicio: sitio.inicio, pdf: `${BASE}web/pdf.js${v}`,
  categorias: categorias.map(({ id, nombre }) => ({ id, nombre })), alergenos, secciones,
  productos: Object.fromEntries(Object.entries(productos).filter(([k]) => usados.has(k)).map(([k, { nombre, uno, varios, seccion, unidad, venta, basico }]) => [k, { nombre, uno, varios, seccion, unidad, venta, basico }])),
  consejos: consejos.map(({ id, texto, temporada, alta }) => ({ id, texto, temporada, alta })), novedades, recetas: resumenes
})};\n`;
for (const f of fs.readdirSync(ruta('diseno/fuentes'))) salida[`web/fuentes/${f}`] = fs.readFileSync(ruta('diseno/fuentes', f));

salida['version.json'] = `${JSON.stringify({ version: VERSION, revision: novedades.revision, recetas: recetas.length })}\n`;
salida['manifest.webmanifest'] = `${JSON.stringify({
  name: sitio.nombre, short_name: sitio.nombre, description: sitio.descripcion, lang: 'es', id: BASE, start_url: BASE, scope: BASE, display: 'standalone', background_color: '#ffffff', theme_color: '#c5366f',
  icons: [{ src: 'iconos/icono-192.png', sizes: '192x192', type: 'image/png' }, { src: 'iconos/icono-512.png', sizes: '512x512', type: 'image/png' }, { src: 'iconos/icono-512-recortable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 1)}\n`;
salida['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[[URLB, novedades.revision], ...recetas.map((r) => [abs(`recetas/${r.slug}/`), r.revisada])].map(([u, d]) => `<url><loc>${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`;
salida['robots.txt'] = `User-agent: *\nAllow: /\nSitemap: ${URLB}sitemap.xml\n`;
salida['sw.js'] = leer('herramientas/plantilla-sw.js').replace("'__VERSION__'", JSON.stringify(VERSION)).replace("'__BASE__'", JSON.stringify(BASE))
  .replace("['__NUCLEO__']", JSON.stringify([BASE, `${BASE}sin-conexion.html`, `${BASE}web/estilo.css${v}`, `${BASE}web/indice.js${v}`, `${BASE}web/recetario.js${v}`, `${BASE}web/pdf.js${v}`, `${BASE}web/fuentes/titulos.woff2`, `${BASE}web/fuentes/texto.woff2`, `${BASE}iconos/icono-180.png`, `${BASE}iconos/icono.svg`, `${BASE}manifest.webmanifest`]))
  .replace("['__MINIS__']", JSON.stringify(resumenes.slice(0, 80).map((r) => `${BASE}imagenes/${r.slug}-mini.jpg`)));

/* ---- Escribir ---- */
fs.rmSync(ruta('web'), { recursive: true, force: true });
fs.rmSync(ruta('recetas'), { recursive: true, force: true });
for (const [p, t] of Object.entries(salida)) { fs.mkdirSync(path.dirname(ruta(p)), { recursive: true }); fs.writeFileSync(ruta(p), t); }
if (avisos.length) console.log(`! ${avisos.length} avisos\n- ${avisos.join('\n- ')}`);
console.log(`✓ ${recetas.length} recetas, ${consejos.length} consejos, versión ${VERSION}`);
