// Generado por herramientas/construir.mjs. No lo edites: cambia los archivos de «diseno».
(() => {
'use strict';
// Lo que comparten la web y el generador: textos fijos y la fila de una receta en las listas.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Para buscar sin acentos ni mayúsculas.
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f·’']/g, '').toLowerCase();

const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
const ESTADO = { probada: 'Probada', 'por-probar': 'Por probar' };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ESTACIONES = { primavera: [3, 4, 5], verano: [6, 7, 8], otono: [9, 10, 11], invierno: [12, 1, 2] };

const fechaLarga = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };

// «de noviembre a febrero»
function textoTemporada(meses) {
  if (!meses || !meses.length || meses.length === 12) return 'Todo el año';
  const s = new Set(meses);
  const ini = meses.find((m) => !s.has(m === 1 ? 12 : m - 1));
  let fin = ini;
  while (s.has(fin === 12 ? 1 : fin + 1)) fin = fin === 12 ? 1 : fin + 1;
  return ini === fin ? MESES[ini - 1] : `de ${MESES[ini - 1]} a ${MESES[fin - 1]}`;
}

const icn = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

function fila(r, base, tiempo, nota = '') {
  const lang = r.idioma ? ` lang="${r.idioma}"` : '';
  return `<li class="fila" data-slug="${r.slug}"><a class="fila-enl" href="${base}recetas/${r.slug}/" data-ficha="${r.slug}">`
    + `<img src="${base}imagenes/${r.slug}-mini.jpg" width="96" height="96" alt="" loading="lazy" decoding="async">`
    + `<span class="fila-tx"><span class="fila-n"${lang}>${esc(r.nombre)}</span>`
    + `<span class="fila-d">${tiempo(r.tiempo)}${r.previo ? ` + ${esc(r.previo)}` : ''} · ${DIFICULTAD[r.dificultad]}${r.estado === 'probada' ? ' · Probada' : ''}</span>${nota}</span></a>`
    + `<button type="button" class="ico fav" data-fav="${r.slug}" aria-pressed="false" aria-label="Favorita: ${esc(r.nombre)}">${icn('corazon')}</button></li>`;
}

// Cantidades: redondeo, medidas caseras, textos con cantidades y lista de la compra.
// Lo usan la web (en el móvil) y el generador (al publicar), para que los números sean siempre los mismos.

const NB = '\u00a0';

function num(n, dec = 1) {
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return String(r).replace('.', ',');
}

// Redondea a lo que se puede medir en una cocina: piezas y huevos, enteros.
function redondear(x, unidad) {
  if (unidad === 'ud') return Math.max(1, Math.round(x));
  const paso = unidad === 'ml'
    ? (x < 10 ? 1 : x < 100 ? 5 : x < 1000 ? 10 : 50)
    : (x < 20 ? 1 : x < 100 ? 5 : x < 1000 ? 10 : 50);
  return Math.max(paso, Math.round(x / paso) * paso);
}

function medida(n, unidad) {
  if (unidad === 'ud') return num(n, 0);
  if (n >= 1000) return num(n / 1000, 2) + NB + (unidad === 'g' ? 'kg' : 'l');
  return num(n, 1) + NB + unidad;
}

function quebrado(x) {
  const e = Math.floor(x + 1e-9);
  const f = Math.round((x - e) * 4) / 4;
  if (f === 1) return String(e + 1);
  const s = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[f] || '';
  return e ? e + s : s || '0';
}

const razon = (k) => {
  if (!k) return 1;
  const [a, b] = String(k).split('/');
  return b ? Number(a) / Number(b) : Number(a);
};

// Cantidad de un ingrediente para f = raciones elegidas / raciones de la receta.
function calcular(ing, f = 1, k = 1) {
  const x = ing.cantidad * f * razon(k);
  if (Math.abs(f - 1) < 1e-9 && Math.abs(x - Math.round(x)) < 1e-6) return Math.round(x);
  return redondear(x, ing.unidad);
}

// Menos de un gramo no se puede pesar en casa: es una pizca.
const esPizca = (ing, f, k = 1) => ing.unidad === 'g' && ing.cantidad * f * razon(k) < 0.75;

// Medida casera de lo que se ve en la lista. Si al redondear se aleja mucho, pasa a una medida más pequeña.
function casera(ing, f = 1) {
  if (ing.gramos) {
    const g = f === 1 ? ing.gramos : redondear(ing.gramos * calcular(ing, f) / ing.cantidad, 'g');
    return `unos ${medida(g, 'g')}${calcular(ing, f) > 1 ? ' en total' : ''}`;
  }
  if (!ing.casera) return '';
  let [n, uno, varios] = ing.casera;
  let x = n * (esPizca(ing, f) ? f : calcular(ing, f) / ing.cantidad);
  const redonda = () => { const paso = x >= 4 ? 1 : /cucharadita|vaso|tableta|cubito/.test(uno) ? 0.25 : 0.5; return Math.max(paso, Math.round(x / paso) * paso); };
  let y = redonda(), antes = '';
  if (Math.abs(y - x) / x > 0.15 && /^(vaso|cucharada\b)/.test(uno)) {
    const [k, a, b] = uno.startsWith('vaso') ? [200 / 15, 'cucharada', 'cucharadas'] : [3, uno.replace('cucharada', 'cucharadita'), varios.replace('cucharadas', 'cucharaditas')];
    if (x * k <= 6) { x *= k; uno = a; varios = b; y = redonda(); } else antes = y < x ? 'algo más de ' : 'algo menos de ';
  }
  const t = quebrado(y);
  const de = t === '¼' || t === '¾' ? ' de' : '';
  return `${antes || (ing.caseraAprox ? 'alrededor de ' : '')}${t}${de}${NB}${y <= 1 ? uno : varios}`;
}

// Las piezas de una línea de ingredientes.
function linea(ing, f = 1) {
  const n = calcular(ing, f), justo = ing.cantidad * f;
  const pieza = ing.unidad === 'ud';
  return {
    q: esPizca(ing, f) ? 'una pizca' : medida(n, ing.unidad),
    nombre: pieza ? (n === 1 ? ing.uno : ing.varios) : `de ${ing.nombre}`,
    casera: casera(ing, f),
    nota: ing.nota || '',
    // En las masas y las cremas, medio huevo de más se nota.
    batido: ing.batido && Math.abs(n - justo) / justo > 0.12 ? `Lo justo son ${medida(redondear(justo * ing.batido, 'g'), 'g')} de huevo batido.` : ''
  };
}

// Texto de una cantidad dentro de un paso: «300 g de cebolla», «4 huevos medianos».
function textoCantidad(ing, f = 1, k = 1, modo = '') {
  const n = calcular(ing, f, k);
  const nombre = ing.unidad === 'ud' ? (n === 1 ? ing.uno : ing.varios) : (ing.corto || ing.nombre);
  const q = esPizca(ing, f, k) ? 'una pizca' : medida(n, ing.unidad);
  if (modo === 'n') return nombre;
  if (modo === 'q') return q;
  return `${q}${ing.unidad === 'ud' ? NB : ' de '}${nombre}`;
}

const MARCA = /\{(=?)([^}*:]+)(?:\*([\d/.]+))?(?::(n|q))?\}/g;

// Cambia las marcas {id}, {id*1/3}, {id:n}, {id:q} y {=4} (4 por ración).
function ponerCantidades(texto, porId, f, raciones, envolver = (t) => t) {
  return texto.replace(MARCA, (todo, igual, id, k, modo) => {
    if (igual) return envolver(String(Math.round(Number(id) * raciones)), { por: id });
    const ing = porId[id];
    if (!ing) throw new Error(`La marca ${todo} no corresponde a ningún ingrediente`);
    return envolver(textoCantidad(ing, f, k, modo), { id, k: k || '', modo: modo || '' });
  });
}

function tiempo(min) {
  if (min < 60) return `${min}${NB}min`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h}${NB}h${m ? ` ${m}${NB}min` : ''}`;
}

/* ---- Lista de la compra ---- */

// Qué hay que comprar de una receta: [producto, cantidad, unidad].
function comprasDe(ingredientes, f, productos) {
  const out = [];
  for (const ing of ingredientes) {
    if (ing.compra === null) continue;
    const [p, base, unidad] = ing.compra || [ing.id, ing.cantidad];
    const prod = productos[p];
    if (!prod) throw new Error(`No existe el producto «${p}» en compra.json`);
    const u = unidad || prod.unidad;
    const directo = ing.unidad === 'ud' && u === 'ud' && base === ing.cantidad;
    out.push([p, directo ? calcular(ing, f) : base * f, u]);
  }
  return out;
}

// Suma los productos iguales. Si las medidas no se pueden sumar, quedan en líneas separadas.
function sumarCompras(listas) {
  const total = new Map();
  for (const lista of listas) {
    for (const [p, c, u] of lista) {
      const clave = `${p}|${u}`;
      total.set(clave, (total.get(clave) || 0) + c);
    }
  }
  return [...total].map(([clave, c]) => { const [p, u] = clave.split('|'); return { clave, p, u, c }; });
}

// Redondea a lo que se vende y dice cuánto se usa: «1 kg de cebollas (usas 850 g)».
function lineaCompra(prod, unidad, cantidad) {
  if (unidad !== prod.unidad) {
    const n = redondear(cantidad, unidad);
    const nombre = unidad === 'ud' ? (n === 1 ? prod.uno || prod.nombre : prod.varios || prod.nombre) : `de ${prod.nombre}`;
    return { texto: `${medida(n, unidad)} ${nombre}`, usas: '' };
  }
  const v = prod.venta;
  const n = Math.max(1, Math.ceil(cantidad / v.tam - 1e-6));
  const vendido = n * v.tam;
  const texto = v.uno ? `${n} ${n === 1 ? v.uno : v.varios}`
    : prod.unidad === 'ud' ? `${vendido} ${prod.nombre}`
      : `${medida(vendido, prod.unidad)} de ${prod.nombre}`;
  if (Math.abs(vendido - cantidad) < 1e-6) return { texto, usas: '' };
  const usado = cantidad < (prod.unidad === 'ud' ? 0.125 : prod.unidad === 'g' ? 0.75 : 0) ? (prod.unidad === 'g' ? 'una pizca' : 'un poco') : prod.unidad === 'ud'
    ? `${quebrado(cantidad)}${v.uno && v.tam > 1 && prod.uno ? ` ${cantidad <= 1 ? prod.uno : prod.varios}` : ''}`
    : medida(redondear(cantidad, prod.unidad), prod.unidad);
  return { texto, usas: `usas ${usado}` };
}

// El plato y el consejo del día. Cambian a las 7:00 con la hora del móvil y no se repiten
// hasta que han salido todos. No guarda nada: repasa los días desde el primero y elige
// siempre lo que hace más tiempo que no sale, así que en todos los móviles sale lo mismo.

const DIA = 86400000;

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// El «día» del recetario empieza a las 7:00.
function diaRecetario(ahora = new Date()) {
  const d = new Date(ahora);
  d.setHours(d.getHours() - 7);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}

const mezcla = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const faltan = (d, mmdd) => {
  const [m, x] = mmdd.split('-').map(Number);
  let f = new Date(d.getFullYear(), m - 1, x, 12);
  if (f < d) f = new Date(d.getFullYear() + 1, m - 1, x, 12);
  return Math.round((f - d) / DIA);
};

// lista: [{ id, alta, temporada?, todoElAno?, dias? }]
function elegirDelDia(lista, hoy, inicio) {
  if (!lista.length) return null;
  const visto = new Map();
  const [a, m, x] = inicio.split('-').map(Number);
  let elegido = null;
  for (let d = new Date(a, m - 1, x, 12), n = 1; iso(d) <= iso(hoy); d.setDate(d.getDate() + 1), n++) {
    const fecha = iso(d), mes = d.getMonth() + 1, mmdd = fecha.slice(5);
    const hay = lista.filter((r) => (r.alta || inicio) <= fecha);
    if (!hay.length) continue;
    let posibles = hay.filter((r) => !r.temporada || r.temporada.includes(mes));
    if (!posibles.length) posibles = hay.filter((r) => r.todoElAno);
    if (!posibles.length) posibles = hay;
    const senalado = hay.find((r) => (r.dias || []).includes(mmdd));
    if (senalado) elegido = senalado;
    else {
      // Lo que tiene un día señalado cercano se guarda para ese día.
      const libres = posibles.filter((r) => !(r.dias || []).some((q) => faltan(d, q) <= posibles.length));
      elegido = (libres.length ? libres : posibles).reduce((mejor, r) => {
        const v = visto.get(r.id) || 0, w = visto.get(mejor.id) || 0;
        return v < w || (v === w && mezcla(r.id) < mezcla(mejor.id)) ? r : mejor;
      });
    }
    visto.set(elegido.id, n);
  }
  return elegido || lista[0];
}

// La web en el móvil: menús, fichas, buscador, compra, modo cocina, temporizadores y copias.
// El generador lo une con comun.js, cantidades.js y hoy.js en web/recetario.js.




const R = window.RECETARIO;
const BASE = R.base;
const PROPIA = location.pathname;
const html = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const ic = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const receta = Object.fromEntries(R.recetas.map((r) => [r.slug, r]));
const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const desdeIcono = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const may = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Nombre de un producto sin la aclaración que va detrás de la coma.
const breve = (p) => R.productos[p].nombre.split(',')[0];
const lg = (r) => (r.idioma ? ` lang="${r.idioma}"` : '');

/* ---- Memoria del móvil ---- */
const mem = {
  leer(k, si = null) { try { const v = localStorage.getItem('rct.' + k); return v === null ? si : JSON.parse(v); } catch { return si; } },
  guardar(k, v) { try { localStorage.setItem('rct.' + k, JSON.stringify(v)); return true; } catch { return false; } },
  quitar(k) { try { localStorage.removeItem('rct.' + k); } catch { /* sin memoria */ } }
};
let favoritas = new Set(mem.leer('favoritas', []));
let siempre = new Set(mem.leer('siempre', Object.keys(R.productos).filter((p) => R.productos[p].basico)));
let lista = { recetas: {}, hechos: [], sueltos: [], ...mem.leer('lista', {}) };
let tengo = new Set(mem.leer('tengo', []));
let cronos = mem.leer('cronos', []);

/* ---- Ventanas: el botón de volver cierra la de arriba ---- */
const pila = [];
let cerrando = false;

function ventana(id, titulo, clase = '') {
  let d = document.getElementById(id);
  if (!d) {
    d = document.createElement('dialog');
    d.id = id;
    d.className = `ventana ${clase}`;
    d.setAttribute('aria-labelledby', `${id}-t`);
    d.innerHTML = `<div class="v-cab"><h2 class="v-tit" id="${id}-t">${titulo}</h2><button type="button" class="ico" data-h="cerrar" aria-label="Cerrar">${ic('cerrar')}</button></div><div class="v-cuerpo" tabindex="-1"></div>`;
    document.body.append(d);
    prepararDialogo(d);
  }
  return d;
}

function prepararDialogo(d) {
  d.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener('close', () => { if (!cerrando && pila.at(-1)?.d === d) history.back(); });
  d.addEventListener('click', (e) => { if (e.target === d) cerrar(); });
}

function abrir(d, op = {}) {
  toast.hidden = true;
  pila.push({ d, ...op, antes: document.title, foco: document.activeElement });
  history.pushState({ n: pila.length }, '', op.url || location.href);
  if (op.titulo) document.title = op.titulo;
  if (!d.open) d.showModal();
  html.classList.add('con-ventana');
  flotantes();
}

const cerrar = () => { if (pila.length) history.back(); };

addEventListener('popstate', (e) => {
  const n = e.state?.n || 0;
  cerrando = true;
  while (pila.length > n) {
    const c = pila.pop();
    if (c.d.open) c.d.close();
    document.title = c.antes;
    c.alCerrar?.();
    c.foco?.focus?.({ preventScroll: true });
  }
  setTimeout(() => { cerrando = false; }, 0);
  if (!pila.length) {
    html.classList.remove('con-ventana');
    if (location.pathname !== PROPIA) { location.reload(); return; }
    ponerseAlDia();
  }
  flotantes();
});

// El aviso y los temporizadores tienen que estar en la ventana de arriba para poder tocarlos.
const dock = document.createElement('div');
dock.className = 'dock';
dock.setAttribute('aria-label', 'Temporizadores en marcha');
const toast = document.createElement('div');
toast.className = 'toast';
toast.hidden = true;
toast.setAttribute('role', 'status');

function flotantes() {
  const arriba = pila.at(-1)?.d;
  if (arriba) {
    const pie = $('.k-pie', arriba);
    if (pie) pie.before(dock); else arriba.append(dock);
    arriba.append(toast);
  } else document.body.append(dock, toast);
}

let relojToast;
function avisar(texto, boton, accion) {
  toast.innerHTML = `<span>${esc(texto)}</span>${boton ? `<button type="button">${esc(boton)}</button>` : ''}`;
  if (boton) $('button', toast).onclick = () => { toast.hidden = true; accion(); };
  toast.hidden = false;
  // Por encima de los botones del modo cocina y de los temporizadores, para no taparlos.
  const pie = pila.at(-1)?.d.id === 'v-cocina' ? $('#v-cocina .k-pie').offsetHeight : 0;
  toast.style.setProperty('--suelo', `${pie + (dock.childElementCount ? dock.offsetHeight + 6 : 0)}px`);
  clearTimeout(relojToast);
  relojToast = setTimeout(() => { toast.hidden = true; }, boton ? 9000 : 3800);
}

/* ---- Hoy ---- */
let diaPintado = '';
function pintarHoy() {
  const caja = $('#hoy');
  const ahora = new Date();
  const f = $('#fecha');
  if (f) f.textContent = `${['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][ahora.getDay()]}, ${ahora.getDate()} de ${MESES[ahora.getMonth()]}`;
  if (!caja) return;
  const dia = diaRecetario(ahora);
  if (diaPintado === iso(dia)) return;
  diaPintado = iso(dia);
  const p = elegirDelDia(R.recetas.map((r) => ({ ...r, id: r.slug })), dia, R.inicio);
  const c = elegirDelDia(R.consejos, dia, R.inicio);
  if (!p) { caja.hidden = true; return; }
  const cat = R.categorias.find((x) => x.id === p.categoria);
  caja.innerHTML = `<a class="hoy-plato" href="${BASE}recetas/${p.slug}/" data-ficha="${p.slug}"><img src="${BASE}imagenes/${p.slug}.jpg" width="1200" height="800" alt="${esc(p.alt)}" decoding="async"><span class="hoy-tx"><span class="hoy-k">Hoy, el plato del día</span><span class="hoy-n"${lg(p)}>${esc(p.nombre)}</span><span class="hoy-d">${esc(cat.nombre)} · ${tiempo(p.tiempo)} · ${DIFICULTAD[p.dificultad]}</span>${ic('adelante')}</span></a>`
    + (c ? `<p class="hoy-consejo">${ic('bombilla')}<span><b>El consejo de hoy</b>${esc(c.texto)}</span></p>` : '');
}

/* ---- Menús ---- */
function plegar(nodo, abierto) {
  nodo.classList.toggle(nodo.classList.contains('sec') ? 'abierta' : 'abierto', abierto);
  $('[aria-expanded]', nodo).setAttribute('aria-expanded', abierto);
}

/* ---- Buscador y filtros ---- */
const F = { q: '', tiempo: '', dificultad: '', temporada: '', gluten: false, lactosa: false, vispera: false, sin: '' };
const nombreAlergeno = Object.fromEntries(R.alergenos.map((a) => [a.id, a.nombre]));

function filtrar() {
  const caja = $('#resultados');
  if (!caja) return;
  const palabras = norm(F.q).split(/\s+/).filter(Boolean);
  const activos = ['tiempo', 'dificultad', 'temporada', 'gluten', 'lactosa', 'vispera', 'sin'].filter((k) => F[k]);
  const cifra = $('#n-filtros');
  cifra.textContent = activos.length || '';
  $('#menus').classList.toggle('oculto', palabras.length > 0 || activos.length > 0);
  $('#filtro-nota').textContent = F.lactosa ? '«Sin lactosa» no es «sin leche»: quien tiene alergia a la leche no puede fiarse de este filtro. Oculta el alérgeno «leche».'
    : F.gluten ? 'Mira siempre la etiqueta de los productos elaborados: la ficha te dice cuáles.'
      : F.sin ? `Oculta lo que lleva ${nombreAlergeno[F.sin].toLowerCase()}. Si hay riesgo de trazas, lo verás debajo del nombre.` : '';
  if (!palabras.length && !activos.length) { caja.innerHTML = ''; caja.hidden = true; return; }
  const mes = new Date().getMonth() + 1;
  const meses = F.temporada === 'ahora' ? [mes] : ESTACIONES[F.temporada];
  const sale = R.recetas.filter((r) => palabras.every((p) => r.busca.includes(p))
    && (!F.tiempo || r.tiempo <= Number(F.tiempo)) && (!F.dificultad || r.dificultad === F.dificultad)
    && (!meses || !r.temporada.length || r.temporada.some((m) => meses.includes(m)))
    && (!F.gluten || r.sinGluten) && (!F.lactosa || r.sinLactosa) && (!F.vispera || r.vispera)
    && (!F.sin || !r.lleva.includes(F.sin)));
  // Primero lo que coincide en el nombre.
  if (palabras.length) sale.sort((a, b) => (norm(b.nombre).includes(palabras[0]) ? 1 : 0) - (norm(a.nombre).includes(palabras[0]) ? 1 : 0));
  caja.hidden = false;
  caja.innerHTML = `<div class="res-cab"><h2 class="tit" aria-live="polite">${sale.length === 1 ? '1 receta' : `${sale.length} recetas`}</h2><button type="button" class="enlace" data-h="limpiar">Quitar todo</button></div>`
    + (sale.length ? `<ul class="filas">${sale.map((r) => fila(r, BASE, tiempo, F.sin && r.trazas.includes(F.sin) ? `<span class="fila-nota">Posibles trazas de ${nombreAlergeno[F.sin].toLowerCase()}: mira la etiqueta</span>` : '')).join('')}</ul>`
      : '<p class="vacio">No hay ninguna receta con eso. Prueba con menos filtros o con otra palabra.</p>');
  pintarFavoritas();
}

function limpiarFiltros() {
  Object.assign(F, { q: '', tiempo: '', dificultad: '', temporada: '', gluten: false, lactosa: false, vispera: false, sin: '' });
  $('#q').value = '';
  $$('#filtros select').forEach((s) => { s.value = ''; s.classList.remove('puesto'); });
  $$('#filtros [aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  filtrar();
}

/* ---- Favoritas y copia ---- */
function pintarFavoritas() {
  $$('[data-fav]').forEach((b) => b.setAttribute('aria-pressed', favoritas.has(b.dataset.fav)));
  $$('#n-favoritas').forEach((c) => { c.textContent = favoritas.size || ''; });
}

function verFavoritas() {
  const d = ventana('v-favoritas', 'Favoritas', 'media');
  const hay = R.recetas.filter((r) => favoritas.has(r.slug));
  $('.v-cuerpo', d).innerHTML = (hay.length ? `<ul class="filas">${hay.map((r) => fila(r, BASE, tiempo)).join('')}</ul>`
    : '<p class="vacio">Aún no tienes ninguna. Toca el corazón de una receta y aparecerá aquí.</p>')
    + `<div class="caja"><h3 class="tit">Copia de seguridad</h3><p>Las favoritas, la lista de la compra y lo que siempre tienes en casa se guardan solo en este móvil. Saca una copia de vez en cuando.</p><div class="fila-boton"><button type="button" class="btn" data-h="sacar-copia">${ic('descargar')}Sacar copia</button><button type="button" class="btn" data-h="recuperar-copia">${ic('subir')}Recuperar copia</button></div><input type="file" id="copia" accept=".txt,.json,text/plain,application/json" class="oculto" aria-label="Archivo de la copia"></div>`;
  pintarFavoritas();
  return d;
}

async function sacarCopia() {
  const datos = { recetario: 1, fecha: iso(new Date()), favoritas: [...favoritas], siempre: [...siempre], tengo: [...tengo], lista };
  await entregar(new File([JSON.stringify(datos, null, 1)], `recetario-copia-${datos.fecha}.txt`, { type: 'text/plain' }), 'Copia del recetario');
}

async function recuperarCopia(archivo) {
  try {
    const d = JSON.parse(await archivo.text());
    if (!d.recetario || !Array.isArray(d.favoritas)) throw new Error('otro archivo');
    favoritas = new Set([...favoritas, ...d.favoritas.filter((s) => receta[s])]);
    if (Array.isArray(d.siempre)) siempre = new Set(d.siempre.filter((p) => R.productos[p]));
    if (Array.isArray(d.tengo)) tengo = new Set(d.tengo.filter((p) => R.productos[p]));
    if (d.lista?.recetas) lista = { recetas: Object.fromEntries(Object.entries(d.lista.recetas).filter(([s, n]) => receta[s] && n > 0)), hechos: d.lista.hechos || [], sueltos: d.lista.sueltos || [] };
    mem.guardar('favoritas', [...favoritas]); mem.guardar('siempre', [...siempre]); mem.guardar('tengo', [...tengo]); mem.guardar('lista', lista);
    verFavoritas(); contarCompra();
    avisar('Copia recuperada');
  } catch { avisar('Ese archivo no es una copia del recetario'); }
}

// Entrega un archivo: en el iPhone, con el menú de compartir; en el resto, como descarga.
async function entregar(archivo, titulo) {
  if (navigator.canShare?.({ files: [archivo] }) && (esIphone || desdeIcono)) {
    try { await navigator.share({ files: [archivo], title: titulo }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = archivo.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* ---- Fichas ---- */
const fichaActual = () => $('.ficha', pila.map((c) => c.d).reverse().find((d) => $('.ficha', d)) || $('main'));
const datosDe = (art) => (art.datos ||= JSON.parse($('.f-json', art).textContent));

async function abrirFicha(slug, luego) {
  const r = receta[slug];
  if (!r) return;
  const d = ventana('v-ficha', 'Receta');
  const cuerpo = $('.v-cuerpo', d);
  cuerpo.classList.add('con-ficha');
  $('.v-tit', d).textContent = R.categorias.find((c) => c.id === r.categoria).nombre;
  const url = `${BASE}recetas/${slug}/`;
  cuerpo.innerHTML = '<p class="cargando">Abriendo la receta…</p>';
  if (pila.at(-1)?.d === d) history.replaceState({ n: pila.length }, '', url);
  else abrir(d, { url, titulo: `${r.nombre} · ${R.nombre}`, alCerrar: () => { cuerpo.innerHTML = ''; } });
  document.title = `${r.nombre} · ${R.nombre}`;
  try {
    const res = await fetch(url);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const art = $('article.ficha', doc);
    if (!art || art.dataset.slug !== slug) throw new Error('sin ficha');
    if (location.pathname !== url) return;
    cuerpo.replaceChildren(document.adoptNode(art));
    cuerpo.scrollTop = 0;
    prepararFicha($('.ficha', cuerpo));
    luego?.();
  } catch {
    cuerpo.innerHTML = `<div class="ficha"><p class="vacio" style="margin-top:20px">Ahora mismo no hay conexión y esta receta aún no la habías abierto en este móvil. Las que ya has visto sí se abren.</p><div class="fila-boton"><button type="button" class="btn" data-ficha="${slug}">Volver a probar</button></div></div>`;
  }
}

function prepararFicha(art) {
  const d = datosDe(art);
  const c = cocinando();
  const aqui = c?.slug === d.slug;
  ponerRaciones(art, (aqui && c.raciones) || lista.recetas[d.slug] || d.base);
  pintarFavoritas();
  if (aqui && c.paso > 0) $('[data-h=cocinar] span', art).textContent = `Seguir cocinando: paso ${c.paso}`;
}

function ponerRaciones(art, n) {
  const d = datosDe(art);
  n = Math.min(40, Math.max(1, n));
  art.raciones = n;
  const f = n / d.base;
  const por = Object.fromEntries(d.ingredientes.map((i) => [i.id, i]));
  $$('.raciones', art).forEach((c) => {
    $('output', c).innerHTML = `<b>${n}</b>${n === 1 ? d.unidad1 : d.unidad}`;
    $('[data-h=menos]', c).disabled = n <= 1;
    $('[data-h=mas]', c).disabled = n >= 40;
  });
  $$('.ings [data-i]', art).forEach((li) => {
    const i = por[li.dataset.i], l = linea(i, f);
    $('.q', li).textContent = l.q;
    $('.nom', li).textContent = l.nombre + (l.nota ? `, ${l.nota}` : '');
    const s = $('small', li);
    if (s) s.textContent = l.casera ? `(${l.casera})` : '';
    const p = $('.prueba', li), h = $('.batido', li);
    if (p) p.hidden = f <= 1;
    if (h) { h.textContent = l.batido; h.hidden = !l.batido; }
  });
  $$('.q[data-t]', art).forEach((q) => { q.textContent = textoCantidad(por[q.dataset.t], f, q.dataset.k || 1, q.dataset.m || ''); });
  $$('.q[data-por]', art).forEach((q) => { q.textContent = Math.round(q.dataset.por * n); });
  const e = $('.escala', art);
  if (e) e.hidden = Math.abs(f - 1) < 1e-9;
  pintarCompraFicha(art);
}

/* ---- Compra ---- */
const seccionDe = (p) => R.productos[p].seccion;

function agrupar(lineas) {
  return R.secciones.map((s) => ({ ...s, lineas: lineas.filter((l) => seccionDe(l.p) === s.id).sort((a, b) => R.productos[a.p].nombre.localeCompare(R.productos[b.p].nombre, 'es')) })).filter((s) => s.lineas.length);
}

const lineaHTML = (l, hechos) => {
  const t = lineaCompra(R.productos[l.p], l.u, l.c);
  return `<li class="c-lin"><label><input type="checkbox" data-c="${l.clave}"${hechos.includes(l.clave) ? ' checked' : ''}><span>${esc(t.texto)}${t.usas ? ` <small>(${esc(t.usas)})</small>` : ''}</span></label><button type="button" class="ico" data-siempre="${l.p}" aria-pressed="${siempre.has(l.p)}" aria-label="${siempre.has(l.p) ? 'Dejar de ocultar' : 'Siempre tengo en casa'}: ${esc(R.productos[l.p].nombre)}">${ic('casa')}</button></li>`;
};

function listaHTML(lineas, hechos) {
  const casa = lineas.filter((l) => siempre.has(l.p));
  const faltan = lineas.filter((l) => !siempre.has(l.p));
  return agrupar(faltan).map((s) => `<div class="c-sec"><h3>${s.nombre}</h3><ul>${s.lineas.map((l) => lineaHTML(l, hechos)).join('')}</ul></div>`).join('')
    + (casa.length ? `<details class="pliega"><summary>${ic('casa')}Ya lo tienes en casa (${casa.length})</summary><p class="al-nota">No sale en la lista. Toca la casita para volver a incluirlo.</p><ul>${casa.map((l) => lineaHTML(l, hechos)).join('')}</ul></details>` : '');
}

function textoLista(titulo, lineas, hechos, sueltos = []) {
  const quedan = lineas.filter((l) => !siempre.has(l.p) && !hechos.includes(l.clave));
  const partes = agrupar(quedan).map((s) => `*${s.nombre}*\n${s.lineas.map((l) => { const t = lineaCompra(R.productos[l.p], l.u, l.c); return `• ${t.texto}${t.usas ? ` (${t.usas})` : ''}`; }).join('\n')}`);
  const otros = sueltos.filter((s) => !s.ok).map((s) => `• ${s.t}`);
  if (otros.length) partes.push(`*Otras cosas*\n${otros.join('\n')}`);
  return `*Lista de la compra*\n${titulo}\n\n${partes.join('\n\n')}`;
}

const enlaceMensaje = (texto) => (esIphone ? 'whatsapp://send?text=' : 'https://wa.me/?text=') + encodeURIComponent(texto);

function pintarCompraFicha(art) {
  const d = datosDe(art), caja = $('[data-lista]', art);
  if (!caja) return;
  const hechos = mem.leer('ficha.' + d.slug, []);
  const lineas = sumarCompras([comprasDe(d.ingredientes, art.raciones / d.base, R.productos)]);
  const abierta = $('details', caja)?.open;
  caja.innerHTML = listaHTML(lineas, hechos);
  if (abierta) $('details', caja).open = true;
  $('[data-h=mandar]', art).href = enlaceMensaje(textoLista(`${d.nombre} (${art.raciones})`, lineas, hechos));
  const b = $('[data-h=a-la-lista] span', art);
  if (b) b.textContent = lista.recetas[d.slug] ? (lista.recetas[d.slug] === art.raciones ? 'Quitar de la lista' : `Cambiar a ${art.raciones} en la lista`) : 'Añadir a la lista';
}

const lineasDeLista = () => sumarCompras(Object.entries(lista.recetas).filter(([s]) => receta[s]).map(([s, n]) => receta[s].compras.map(([p, c, u, ud]) => [p, ud ? Math.max(1, Math.round(c * n / receta[s].base)) : c * n / receta[s].base, u])));

function contarCompra() {
  const n = Object.keys(lista.recetas).length + lista.sueltos.filter((s) => !s.ok).length;
  $$('#n-compra').forEach((c) => { c.textContent = n || ''; });
}

function guardarLista() { mem.guardar('lista', lista); contarCompra(); }

function verCompra() {
  const d = ventana('v-compra', 'Lista de la compra', 'media');
  const cuerpo = $('.v-cuerpo', d);
  const recs = Object.entries(lista.recetas).filter(([s]) => receta[s]);
  const lineas = lineasDeLista();
  const vivas = new Set(lineas.map((l) => l.clave));
  lista.hechos = lista.hechos.filter((h) => vivas.has(h));
  const abierta = $('details', cuerpo)?.open, y = cuerpo.scrollTop;
  const texto = textoLista(recs.map(([s, n]) => `${receta[s].nombre} (${n})`).join(', '), lineas, lista.hechos, lista.sueltos);
  cuerpo.innerHTML = (recs.length ? `<div>${recs.map(([s, n]) => `<div class="c-rec"><span${lg(receta[s])}>${esc(receta[s].nombre)}</span><button type="button" class="mini" data-h="r-menos" data-s="${s}" aria-label="Menos raciones de ${esc(receta[s].nombre)}">${ic('menos')}</button><output>${n}</output><button type="button" class="mini" data-h="r-mas" data-s="${s}" aria-label="Más raciones de ${esc(receta[s].nombre)}">${ic('mas')}</button><button type="button" class="ico" data-h="r-fuera" data-s="${s}" aria-label="Quitar ${esc(receta[s].nombre)}">${ic('cerrar')}</button></div>`).join('')}</div>`
    : '<p class="vacio">La lista está vacía. Abre una receta y toca «Añadir a la lista»; puedes juntar varias. También puedes escribir cosas sueltas aquí abajo.</p>')
    + (lineas.length ? `<div>${listaHTML(lineas, lista.hechos)}</div>` : '')
    + `<div class="c-sec"><h3>Otras cosas</h3><form class="suelto" data-f="suelto"><input name="t" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="Pan, servilletas…" aria-label="Añadir una cosa suelta"><button class="btn" aria-label="Añadir">${ic('mas')}</button></form><ul>${lista.sueltos.map((s, i) => `<li class="c-lin"><label><input type="checkbox" data-suelto="${i}"${s.ok ? ' checked' : ''}><span>${esc(s.t)}</span></label><button type="button" class="ico" data-h="s-fuera" data-n="${i}" aria-label="Quitar ${esc(s.t)}">${ic('cerrar')}</button></li>`).join('')}</ul></div>`
    + (recs.length || lista.sueltos.length ? `<div class="fila-boton"><a class="btn pri" href="${esc(enlaceMensaje(texto))}"${esIphone ? '' : ' target="_blank" rel="noopener"'}>${ic('mensaje')}Enviar por WhatsApp</a><button type="button" class="btn" data-h="copiar-lista">${ic('lista')}Copiar</button><button type="button" class="btn" data-h="vaciar">${ic('papelera')}Vaciar</button></div><p class="al-nota">Se abre con la lista escrita y la envías tú. Lo que has marcado no se manda.</p>` : '');
  if (abierta && $('details', cuerpo)) $('details', cuerpo).open = true;
  cuerpo.scrollTop = y;
  cuerpo.texto = texto;
  return d;
}

/* ---- Con lo que tengo en casa ---- */
function verTengo() {
  const d = ventana('v-tengo', 'Con lo que tengo en casa', 'media');
  const cuerpo = $('.v-cuerpo', d);
  const y = cuerpo.scrollTop;
  const usados = new Set(R.recetas.flatMap((r) => r.compras.map((c) => c[0])));
  const elegibles = [...usados].filter((p) => !siempre.has(p));
  const puntuadas = R.recetas.map((r) => {
    const pide = [...new Set(r.compras.map((c) => c[0]))].filter((p) => !siempre.has(p) && !r.opcionales.includes(p));
    return { r, faltan: pide.filter((p) => !tengo.has(p)), tiene: pide.filter((p) => tengo.has(p)).length };
  });
  const ya = puntuadas.filter((x) => !x.faltan.length);
  const poco = puntuadas.filter((x) => x.faltan.length && x.faltan.length <= 4 && x.tiene).sort((a, b) => a.faltan.length - b.faltan.length || b.tiene - a.tiene);
  const falta = (x) => `<span class="fila-nota">Te falta: ${x.faltan.map((p) => esc(breve(p))).join(', ')}</span>`;
  cuerpo.innerHTML = '<p>Toca lo que tienes. La sal, el aceite y lo que hayas marcado con la casita ya cuentan.</p>'
    + (ya.length ? `<div><h3 class="tit">Puedes hacerlo ya</h3><ul class="filas" style="margin-top:8px">${ya.map((x) => fila(x.r, BASE, tiempo)).join('')}</ul></div>` : '')
    + (poco.length ? `<div><h3 class="tit">Te falta poco</h3><ul class="filas" style="margin-top:8px">${poco.map((x) => fila(x.r, BASE, tiempo, falta(x))).join('')}</ul></div>` : '')
    + (!ya.length && !poco.length ? `<p class="vacio">${tengo.size ? 'Con eso aún no sale ninguna. Marca algo más.' : 'Aún no has marcado nada.'}</p>` : '')
    + R.secciones.map((s) => { const e = elegibles.filter((p) => seccionDe(p) === s.id).sort((a, b) => R.productos[a].nombre.localeCompare(R.productos[b].nombre, 'es')); return e.length ? `<div><h3 class="tit" style="margin-bottom:8px">${s.nombre}</h3><div class="chips">${e.map((p) => `<button type="button" class="chip" data-tengo="${p}" aria-pressed="${tengo.has(p)}">${esc(may(breve(p)))}</button>`).join('')}</div></div>` : ''; }).join('')
    + (tengo.size ? '<div class="fila-boton"><button type="button" class="btn" data-h="tengo-nada">Desmarcar todo</button></div>' : '');
  cuerpo.scrollTop = y;
  pintarFavoritas();
  return d;
}

/* ---- Novedades ---- */
function verNovedades() {
  const d = ventana('v-novedades', 'Novedades', 'media');
  $('.v-cuerpo', d).innerHTML = `<p>Última revisión: <b>${fechaLarga(R.novedades.revision)}</b></p><ul class="nov">${R.novedades.novedades.map((n) => `<li><span class="cuando">${fechaLarga(n.fecha)}</span><h3 class="tit">${esc(n.titulo)}</h3><p>${esc(n.texto)}</p>${(n.recetas || []).filter((s) => receta[s]).length ? `<div class="chips" style="margin-top:10px">${n.recetas.filter((s) => receta[s]).map((s) => `<a class="chip" style="display:inline-grid;place-items:center;text-decoration:none" href="${BASE}recetas/${s}/" data-ficha="${s}"${lg(receta[s])}>${esc(receta[s].nombre)}</a>`).join('')}</div>` : ''}</li>`).join('')}</ul>`;
  return d;
}

/* ---- Modo cocina ---- */
const K = { art: null, pasos: [], n: 0, bloqueo: null };
const cocinando = () => { const c = mem.leer('cocina'); return c && receta[c.slug] && Date.now() - c.cuando < 12 * 3600e3 ? c : null; };

function dialogoCocina() {
  let d = $('#v-cocina');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'v-cocina';
    d.className = 'cocina';
    d.setAttribute('aria-label', 'Modo cocina');
    d.innerHTML = `<div class="k-cab"><div><b></b><span></span></div><button type="button" class="ico" data-h="cerrar" aria-label="Salir del modo cocina">${ic('cerrar')}</button></div><div class="k-barra"><i></i></div><div class="k-cuerpo" tabindex="0" aria-live="polite"></div><div class="k-pie"><button type="button" class="btn" data-h="k-antes">${ic('atras')}Atrás</button><button type="button" class="btn pri" data-h="k-luego"><span>Siguiente</span>${ic('adelante')}</button></div>`;
    document.body.append(d);
    prepararDialogo(d);
    d.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') moverPaso(1); if (e.key === 'ArrowLeft') moverPaso(-1); });
  }
  return d;
}

function cocinar(art) {
  const datos = datosDe(art);
  const c = cocinando();
  K.art = art;
  K.pasos = $$('.pasos > li', art);
  K.n = c?.slug === datos.slug ? Math.min(c.paso, K.pasos.length) : 0;
  const d = dialogoCocina();
  $('.k-cab b', d).textContent = datos.nombre;
  abrir(d, { alCerrar: () => { soltarPantalla(); $('.k-cuerpo', d).innerHTML = ''; if (K.art?.isConnected) prepararFicha(K.art); avisoCocina(); } });
  prepararSonido();
  pintarPaso();
  encenderPantalla();
}

function pintarPaso() {
  const d = $('#v-cocina'), datos = datosDe(K.art), total = K.pasos.length;
  const cuerpo = $('.k-cuerpo', d);
  mem.guardar('cocina', { slug: datos.slug, paso: K.n, raciones: K.art.raciones, cuando: Date.now() });
  $('.k-cab span', d).textContent = K.n ? `Paso ${K.n} de ${total}` : `Para ${K.art.raciones} ${K.art.raciones === 1 ? datos.unidad1 : datos.unidad}`;
  $('.k-barra i', d).style.width = `${K.n / total * 100}%`;
  if (!K.n) {
    cuerpo.innerHTML = '<h2 class="k-tit">Ten a mano</h2>';
    cuerpo.append(...$$('.ings-parte', K.art).map((p) => p.cloneNode(true)));
  } else {
    const li = K.pasos[K.n - 1];
    cuerpo.innerHTML = `<h2 class="k-tit">${$('h3', li).innerHTML}</h2><p class="k-tx">${$('.tx', li).innerHTML}</p>`;
    const p = $('.punto', li), c = $('.cronos-paso', li);
    if (p) cuerpo.append(p.cloneNode(true));
    if (c) {
      cuerpo.append(c.cloneNode(true));
      if ($$('[data-crono]', c).some((b) => Number(b.dataset.crono) >= 15)) cuerpo.insertAdjacentHTML('beforeend', '<p class="largo">Es una cocción larga. Pon también el temporizador del móvil: si se bloquea la pantalla o cambias de aplicación, este no puede sonar.</p>');
    }
  }
  cuerpo.insertAdjacentHTML('beforeend', '<p class="k-pant" id="k-pant" role="status"></p>');
  pintarPantalla();
  $('[data-h=k-antes]', d).disabled = !K.n;
  $('[data-h=k-antes]', d).style.visibility = K.n ? 'visible' : 'hidden';
  $('[data-h=k-luego] span', d).textContent = !K.n ? 'Empezar' : K.n === total ? 'Terminar' : 'Siguiente';
  cuerpo.scrollTop = 0;
}

function moverPaso(s) {
  if (s > 0 && K.n === K.pasos.length) { mem.quitar('cocina'); K.n = 0; cerrar(); avisar('¡Buen provecho!'); return; }
  K.n = Math.max(0, Math.min(K.pasos.length, K.n + s));
  pintarPaso();
}

// Pantalla siempre encendida.
let pantalla = 'pidiendo';
function versionAntigua() {
  const m = navigator.userAgent.match(/OS (\d+)_(\d+)/);
  return esIphone && desdeIcono && m && (Number(m[1]) < 18 || (Number(m[1]) === 18 && Number(m[2]) < 4));
}
async function encenderPantalla() {
  if (!('wakeLock' in navigator)) { pantalla = 'no'; pintarPantalla(); return; }
  try {
    K.bloqueo = await navigator.wakeLock.request('screen');
    pantalla = versionAntigua() ? 'dudosa' : 'si';
    K.bloqueo.addEventListener('release', () => { K.bloqueo = null; });
  } catch { pantalla = 'no'; }
  pintarPantalla();
}
function soltarPantalla() { K.bloqueo?.release().catch(() => {}); K.bloqueo = null; }
function pintarPantalla() {
  const p = $('#k-pant');
  if (!p) return;
  p.classList.toggle('mal', pantalla === 'no' || pantalla === 'dudosa');
  p.innerHTML = pantalla === 'si' ? `${ic('sol')}La pantalla se queda encendida mientras cocinas.`
    : pantalla === 'pidiendo' ? '' : `${ic('aviso')}<span>Este móvil no me deja mantener la pantalla encendida${pantalla === 'dudosa' ? ' desde el icono' : ''}. Mientras cocinas, pon Ajustes › Pantalla y brillo › Bloqueo automático › Nunca, y acuérdate de volver a dejarlo como estaba.</span>`;
}

function avisoCocina() {
  const caja = $('#aviso-cocina');
  if (!caja) return;
  const c = cocinando();
  const vale = c?.paso > 0;
  caja.innerHTML = vale ? `<button type="button" class="aviso-cocina" data-h="seguir" data-s="${c.slug}">${ic('gorro')}<span>Sigue cocinando<small${lg(receta[c.slug])}>${esc(receta[c.slug].nombre)}, paso ${c.paso}</small></span>${ic('adelante')}</button>` : '';
}

/* ---- Temporizadores ---- */
let audio;
function prepararSonido() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch { /* sin sonido */ }
}
function pitar() {
  if (!audio) return;
  audio.resume?.();
  const t = audio.currentTime + 0.02;
  [[880, 0], [1174, 0.22], [1568, 0.44]].forEach(([hz, s]) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = hz; o.type = 'triangle';
    g.gain.setValueAtTime(0.0001, t + s); g.gain.exponentialRampToValueAtTime(0.9, t + s + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + s + 0.2);
    o.connect(g).connect(audio.destination); o.start(t + s); o.stop(t + s + 0.22);
  });
}
const reloj = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };

function ponerCrono(min, que, nombre) {
  prepararSonido();
  cronos.push({ id: Date.now().toString(36), que, nombre, fin: Date.now() + min * 60000 });
  mem.guardar('cronos', cronos);
  pintarCronos();
  avisar(min >= 15 ? `${que}: ${tiempo(min)}. Pon también el temporizador del móvil.` : `${que}: ${tiempo(min)} en marcha`);
}
function pintarCronos() {
  const ahora = Date.now();
  dock.innerHTML = cronos.map((c) => `<div class="crono" data-id="${c.id}"><div><b>${reloj(c.fin - ahora)}</b>${esc(c.que)}</div><button type="button" data-h="c-mas" aria-label="Un minuto más: ${esc(c.que)}">+1 min</button><button type="button" data-h="c-fuera" aria-label="Quitar temporizador: ${esc(c.que)}">Quitar</button></div>`).join('');
  html.style.setProperty('--dock', cronos.length ? `${dock.offsetHeight}px` : '0px');
}
let suena = null;
function sonar(c) {
  cronos = cronos.filter((x) => x.id !== c.id);
  mem.guardar('cronos', cronos);
  pintarCronos();
  const tarde = Math.round((Date.now() - c.fin) / 60000);
  let d = $('#v-alarma');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'v-alarma'; d.className = 'alarma';
    d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-label', 'Temporizador');
    document.body.append(d);
    d.addEventListener('cancel', (e) => e.preventDefault());
  }
  d.innerHTML = `<h2 class="tit">¡Tiempo!</h2><p><b>${esc(c.que)}</b><br>${esc(c.nombre)}${tarde >= 1 ? `<br>Acabó hace ${tiempo(tarde)}` : ''}</p><button type="button" class="btn" data-h="a-parar">Parar</button><button type="button" class="btn" data-h="a-mas" data-que="${esc(c.que)}" data-nombre="${esc(c.nombre)}">2 minutos más</button>`;
  if (!d.open) d.showModal();
  clearInterval(suena);
  let n = 0;
  pitar();
  suena = setInterval(() => { if (++n > 60) clearInterval(suena); else pitar(); }, 1500);
}
function callar() { clearInterval(suena); suena = null; $('#v-alarma')?.close(); }

setInterval(() => {
  if (!cronos.length) return;
  const ahora = Date.now();
  const fin = !suena && cronos.find((c) => c.fin <= ahora);
  if (fin) { sonar(fin); return; }
  for (const c of cronos) { const b = $(`.crono[data-id="${c.id}"] b`, dock); if (b) b.textContent = reloj(c.fin - ahora); }
}, 250);

/* ---- Imprimir, PDF y compartir ---- */
function bloquesHoja(art) {
  // Se quitan los saltos de línea, pero no los espacios que mantienen juntas la cifra y su unidad.
  const limpio = (x) => (x?.textContent || '').replace(/[ \t\r\n]+/g, ' ').trim();
  const d = datosDe(art), t = (s) => limpio($(s, art));
  const dato = $$('.f-datos li > span', art).map((x) => [x.firstChild.textContent.trim(), limpio($('small', x))]);
  return {
    nombre: d.nombre, idioma: d.idioma,
    meta: [`${art.raciones} ${art.raciones === 1 ? d.unidad1 : d.unidad}`, dato[0].join(' '), dato[1].join(' '), `dificultad ${dato[2][0].toLowerCase()}`].join(' · '),
    alergenos: $$('.al-lista li', art).map((x) => x.textContent).join(', ') || 'ninguno de los 14 en los ingredientes de base',
    trazas: $$('.al-trazas li b', art).map((x) => x.textContent).join(', '),
    otras: $$('.al-otras li b', art).map((x) => x.textContent).join(', '),
    partes: $$('.ings-parte', art).map((p) => ({ titulo: $('h3', p)?.textContent || '', lineas: $$('li', p).map((li) => `${$('.q', li).textContent} ${$('.nom', li).textContent}${$('small', li)?.textContent ? ` ${$('small', li).textContent}` : ''}`) })),
    utensilios: $$('.utensilios b', art).map((x, i) => (i ? x.textContent.charAt(0).toLowerCase() + x.textContent.slice(1) : x.textContent)).join('; '),
    horno: t('.horno span'),
    pasos: $$('.pasos > li', art).map((li) => ({ titulo: $('h3', li).textContent, texto: limpio($('.tx', li)), punto: limpio($('.punto span', li)).replace(/^En su punto: ?/, '') })),
    conservacion: t('.f-conserva')
  };
}

function montarHoja(art) {
  const h = bloquesHoja(art);
  let caja = $('#hoja');
  if (!caja) { caja = document.createElement('section'); caja.id = 'hoja'; document.body.append(caja); }
  caja.innerHTML = `<div class="hoja"><h1${h.idioma ? ` lang="${h.idioma}"` : ''}>${esc(h.nombre)}</h1><p class="h-meta">${esc(h.meta)}</p><p class="h-al"><b>Alérgenos:</b> ${esc(h.alergenos)}.${h.trazas ? ` <b>Posibles trazas:</b> ${esc(h.trazas)}.` : ''}${h.otras ? ` <b>Otras alergias:</b> ${esc(h.otras)}.` : ''}</p><div class="h-col"><div>${h.partes.map((p) => `<h2>${esc(p.titulo || 'Ingredientes')}</h2><ul class="h-ing">${p.lineas.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')}<h2>Herramientas</h2><p>${esc(h.utensilios)}.</p></div><div><h2>Preparación</h2>${h.horno ? `<p>${esc(h.horno)}</p>` : ''}<ol>${h.pasos.map((p) => `<li><b>${esc(p.titulo)}.</b> ${esc(p.texto)}${p.punto ? ` <span class="h-p">En su punto: ${esc(p.punto)}</span>` : ''}</li>`).join('')}</ol><h2>Conservación</h2><p>${esc(h.conservacion)}</p></div></div></div>`;
  // Una receta por hoja: se baja la letra hasta que cabe (A4 menos márgenes: 275 mm de alto).
  const hoja = $('.hoja', caja);
  caja.style.cssText = 'display:block;position:absolute;left:-10000px;top:0';
  const alto = 274 * 96 / 25.4;
  let pt = 11;
  do { hoja.style.setProperty('--letra', `${pt}pt`); pt -= 0.2; } while (hoja.offsetHeight > alto && pt > 6);
  caja.style.cssText = '';
  return h;
}

async function imprimir(art) {
  const h = montarHoja(art);
  if (!desdeIcono) { setTimeout(() => window.print(), 60); return; }
  // Desde el icono del iPhone no se puede imprimir directamente: se crea un PDF y se abre
  // el menú de compartir, que tiene «Imprimir» y «Guardar en Archivos».
  try {
    if (!window.hacerPDF) await new Promise((si, no) => { const s = document.createElement('script'); s.src = R.pdf; s.onload = si; s.onerror = no; document.head.append(s); });
    await entregar(new File([window.hacerPDF(h)], `${datosDe(art).slug}.pdf`, { type: 'application/pdf' }), h.nombre);
  } catch { avisar('No he podido crear el PDF. Vuelve a probar con conexión.'); }
}
addEventListener('beforeprint', () => { const a = fichaActual(); if (a) montarHoja(a); });

async function compartir(art) {
  const d = datosDe(art), url = new URL(`${BASE}recetas/${d.slug}/`, location.origin).href;
  if (navigator.share) { try { await navigator.share({ title: d.nombre, url }); } catch { /* lo ha cerrado */ } return; }
  await copiar(url, 'Enlace copiado');
}
async function copiar(texto, bien) {
  try { await navigator.clipboard.writeText(texto); avisar(bien); } catch { avisar('Este navegador no deja copiar'); }
}

/* ---- Todo lo que se toca ---- */
const acciones = {
  cerrar,
  limpiar: limpiarFiltros,
  desplegar() { $$('.sec,.grp').forEach((n) => plegar(n, true)); },
  plegar() { $$('.sec,.grp').forEach((n) => plegar(n, false)); },
  filtros(b) { const v = $('#filtros'); v.hidden = !v.hidden; b.setAttribute('aria-expanded', !v.hidden); },
  compra() { abrir(verCompra()); },
  tengo() { abrir(verTengo()); },
  favoritas() { abrir(verFavoritas()); },
  novedades() { abrir(verNovedades()); },
  'sacar-copia': sacarCopia,
  'recuperar-copia'() { $('#copia').click(); },
  menos(b, art) { ponerRaciones(art, art.raciones - 1); },
  mas(b, art) { ponerRaciones(art, art.raciones + 1); },
  ir(b, art) { $(`#${b.dataset.a}`, art).scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  cocinar(b, art) { cocinar(art); },
  imprimir(b, art) { imprimir(art); },
  compartir(b, art) { compartir(art); },
  'a-la-lista'(b, art) {
    const s = datosDe(art).slug;
    if (lista.recetas[s] === art.raciones) { delete lista.recetas[s]; avisar('Quitada de la lista'); } else { lista.recetas[s] = art.raciones; avisar('En la lista de la compra', 'Ver lista', () => abrir(verCompra())); }
    guardarLista(); pintarCompraFicha(art);
  },
  'r-mas'(b) { lista.recetas[b.dataset.s] = Math.min(40, lista.recetas[b.dataset.s] + 1); guardarLista(); verCompra(); },
  'r-menos'(b) { lista.recetas[b.dataset.s] = Math.max(1, lista.recetas[b.dataset.s] - 1); guardarLista(); verCompra(); },
  'r-fuera'(b) { const s = b.dataset.s, n = lista.recetas[s]; delete lista.recetas[s]; guardarLista(); verCompra(); avisar('Quitada de la lista', 'Deshacer', () => { lista.recetas[s] = n; guardarLista(); verCompra(); }); },
  's-fuera'(b) { lista.sueltos.splice(Number(b.dataset.n), 1); guardarLista(); verCompra(); },
  vaciar() { const antes = structuredClone(lista); lista = { recetas: {}, hechos: [], sueltos: [] }; guardarLista(); verCompra(); avisar('Lista vacía', 'Deshacer', () => { lista = antes; guardarLista(); verCompra(); }); },
  'copiar-lista'() { copiar($('#v-compra .v-cuerpo').texto.replace(/\*/g, ''), 'Lista copiada'); },
  'tengo-nada'() { tengo.clear(); mem.guardar('tengo', []); verTengo(); },
  'k-antes'() { moverPaso(-1); },
  'k-luego'() { moverPaso(1); },
  seguir(b) { abrirFicha(b.dataset.s, () => cocinar(fichaActual())); },
  'c-mas'(b) { const c = cronos.find((x) => x.id === b.closest('.crono').dataset.id); if (c) c.fin += 60000; mem.guardar('cronos', cronos); pintarCronos(); },
  'c-fuera'(b) { cronos = cronos.filter((x) => x.id !== b.closest('.crono').dataset.id); mem.guardar('cronos', cronos); pintarCronos(); },
  'a-parar': callar,
  'a-mas'(b) { const { que, nombre } = b.dataset; callar(); ponerCrono(2, que, nombre); }
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-h],[data-ficha],[data-fav],[data-crono],[data-siempre],[data-tengo],[data-filtro],.pbtn,.gname');
  if (!b) return;
  const art = b.closest('.ficha');
  if (b.matches('.pbtn')) { const s = b.closest('.sec'); plegar(s, !s.classList.contains('abierta')); return; }
  if (b.matches('.gname')) { const s = b.closest('.grp'); plegar(s, !s.classList.contains('abierto')); return; }
  if (b.dataset.ficha) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    abrirFicha(b.dataset.ficha);
    return;
  }
  if (b.dataset.fav) {
    const s = b.dataset.fav;
    favoritas.has(s) ? favoritas.delete(s) : favoritas.add(s);
    if (!mem.guardar('favoritas', [...favoritas])) avisar('Este navegador no deja guardar favoritas');
    pintarFavoritas();
    return;
  }
  if (b.dataset.crono) { ponerCrono(Number(b.dataset.crono), b.dataset.que, datosDe(K.art && b.closest('.cocina') ? K.art : art).nombre); return; }
  if (b.dataset.siempre) {
    const p = b.dataset.siempre;
    siempre.has(p) ? siempre.delete(p) : siempre.add(p);
    mem.guardar('siempre', [...siempre]);
    if (art) pintarCompraFicha(art); else verCompra();
    avisar(`${may(breve(p))}: ${siempre.has(p) ? 'ya no sale' : 'vuelve a salir'} en la lista`);
    return;
  }
  if (b.dataset.tengo) { const p = b.dataset.tengo; tengo.has(p) ? tengo.delete(p) : tengo.add(p); mem.guardar('tengo', [...tengo]); verTengo(); return; }
  if (b.dataset.filtro) { F[b.dataset.filtro] = !F[b.dataset.filtro]; b.setAttribute('aria-pressed', F[b.dataset.filtro]); filtrar(); return; }
  acciones[b.dataset.h]?.(b, art);
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.c) {
    const art = t.closest('.ficha');
    if (art) {
      const k = 'ficha.' + datosDe(art).slug, h = new Set(mem.leer(k, []));
      t.checked ? h.add(t.dataset.c) : h.delete(t.dataset.c);
      mem.guardar(k, [...h]); pintarCompraFicha(art);
    } else { lista.hechos = lista.hechos.filter((x) => x !== t.dataset.c); if (t.checked) lista.hechos.push(t.dataset.c); guardarLista(); verCompra(); }
  } else if (t.dataset.suelto) { lista.sueltos[t.dataset.suelto].ok = t.checked; guardarLista(); verCompra(); } else if (t.id === 'copia' && t.files[0]) recuperarCopia(t.files[0]);
  else if (t.dataset.sel) { F[t.dataset.sel] = t.value; t.classList.toggle('puesto', !!t.value); filtrar(); }
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.dataset.f !== 'suelto') { document.activeElement?.blur(); return; }
  const v = e.target.t.value.trim();
  if (!v) return;
  lista.sueltos.push({ t: v, ok: false });
  guardarLista(); verCompra();
  $('#v-compra .suelto input').focus();
});
$('#q')?.addEventListener('input', (e) => { F.q = e.target.value; filtrar(); });

/* ---- Siempre al día ---- */
let mirando = false;
async function ponerseAlDia() {
  if (mirando || !navigator.onLine) return;
  mirando = true;
  try {
    const v = await (await fetch(`${BASE}version.json?t=${Date.now()}`, { cache: 'no-store' })).json();
    if (v.version && v.version !== R.version) {
      let probada = '';
      try { probada = sessionStorage.getItem('rct.version'); } catch { /* sin memoria */ }
      const ocupado = pila.length || cronos.length || suena || F.q || document.activeElement?.matches('input,select');
      if (!ocupado && probada !== v.version) {
        try { sessionStorage.setItem('rct.version', v.version); } catch { /* sin memoria */ }
        location.reload();
      } else if (probada !== v.version) avisar('Hay una versión nueva del recetario', 'Actualizar', () => location.reload());
    }
  } catch { /* sin conexión */ } finally { mirando = false; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  pintarHoy();
  if ($('#v-cocina')?.open && !K.bloqueo) encenderPantalla();
  ponerseAlDia();
});
addEventListener('pageshow', (e) => { if (e.persisted) { pintarHoy(); ponerseAlDia(); } });
setInterval(pintarHoy, 60000);

if ('serviceWorker' in navigator && location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname)) {
  navigator.serviceWorker?.register(`${BASE}sw.js`, { scope: BASE, updateViaCache: 'none' }).catch(() => {});
}
if (desdeIcono) navigator.storage?.persist?.().catch(() => {});

/* ---- Al abrir ---- */
if (history.state?.n) history.replaceState({ n: 0 }, '', location.href);
flotantes();
pintarHoy();
avisoCocina();
contarCompra();
pintarFavoritas();
pintarCronos();
const suelta = $('main .ficha');
if (suelta) prepararFicha(suelta);
setTimeout(ponerseAlDia, 1500);

})();
