// Funciona sin conexión y se pone al día sola. Generado a partir de herramientas/plantilla-sw.js.
const VERSION = "2026-12-26-b6d56abe";
const BASE = "/recetario/";
const LISTA = ["/recetario/","/recetario/sin-conexion.html","/recetario/web/estilo.css?v=2026-12-26-b6d56abe","/recetario/web/indice.js?v=2026-12-26-b6d56abe","/recetario/web/recetario.js?v=2026-12-26-b6d56abe","/recetario/web/pdf.js?v=2026-12-26-b6d56abe","/recetario/web/fuentes/titulos.woff2","/recetario/web/fuentes/texto.woff2","/recetario/iconos/icono-180.png","/recetario/iconos/icono.svg","/recetario/manifest.webmanifest"];
const MINIS = ["/recetario/imagenes/bacalla-a-la-llauna-mini.jpg","/recetario/imagenes/canelons-de-sant-esteve-mini.jpg","/recetario/imagenes/endivias-con-queso-azul-mini.jpg","/recetario/imagenes/flan-de-turron-mini.jpg","/recetario/imagenes/fricando-amb-bolets-mini.jpg","/recetario/imagenes/hummus-de-calabaza-mini.jpg","/recetario/imagenes/lentejas-estofadas-mini.jpg","/recetario/imagenes/manzanas-al-horno-mini.jpg","/recetario/imagenes/mejillones-al-vapor-mini.jpg","/recetario/imagenes/pollastre-amb-prunes-i-pinyons-mini.jpg","/recetario/imagenes/tortell-de-reis-mini.jpg","/recetario/imagenes/trinxat-de-la-cerdanya-mini.jpg"];
const NUCLEO = `recetario-${VERSION}`;
const VISTO = 'recetario-visto';

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(NUCLEO);
  await c.addAll(LISTA.map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('recetario-') && k !== NUCLEO && k !== VISTO) await caches.delete(k);
  await self.clients.claim();
  await ponerAlDia();
})()));

// Al llegar una versión nueva, vuelve a bajar lo que ya habías visto.
async function ponerAlDia() {
  const c = await caches.open(VISTO);
  for (const r of await c.keys()) {
    try {
      const n = await fetch(r.url, { cache: 'no-cache' });
      if (n.ok && !n.redirected) await c.put(r.url, n); else if (n.status === 404) await c.delete(r.url);
    } catch { return; }
  }
  for (const u of MINIS) { try { if (!(await c.match(u))) { const n = await fetch(u); if (n.ok) await c.put(u, n); } } catch { return; } }
}

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const p = u.pathname.slice(BASE.length);
  if (p === 'version.json' || p === 'sw.js') return;
  if (p === '' || p === 'index.html') e.respondWith(pagina(BASE, NUCLEO, r));
  else if (/^recetas\/[^/]+\/$/.test(p)) e.respondWith(pagina(u.pathname, VISTO, r));
  else if (p.startsWith('imagenes/')) e.respondWith(imagen(u.pathname, e));
  else if (p.startsWith('web/') || p.startsWith('iconos/') || p === 'manifest.webmanifest') e.respondWith(pieza(r));
});

// Páginas: primero la red, siempre con la última versión; si no hay o tarda, lo guardado.
async function pagina(clave, donde, r) {
  const c = await caches.open(donde);
  const guardada = await c.match(clave);
  const red = fetch(clave, { cache: 'no-cache' }).then(async (n) => { if (n.ok && !n.redirected) await c.put(clave, n.clone()); return n; });
  try {
    const n = guardada ? await Promise.race([red, new Promise((_, no) => { setTimeout(() => no(new Error('tarda')), 4000); })]) : await red;
    if (n.status >= 500 && guardada) return guardada;
    return n;
  } catch {
    red.catch(() => {});
    if (guardada) return guardada;
    return r.mode === 'navigate' ? (await caches.match(`${BASE}sin-conexion.html`)) || Response.error() : Response.error();
  }
}

// Fotos: lo guardado, y se refresca por detrás.
async function imagen(clave, e) {
  const c = await caches.open(VISTO);
  const guardada = await c.match(clave);
  const red = fetch(clave, { cache: 'no-cache' }).then(async (n) => { if (n.ok) await c.put(clave, n.clone()); return n; });
  if (guardada) { e.waitUntil(red.catch(() => {})); return guardada; }
  return red;
}

// Estilos, código e iconos: llevan la versión en la dirección.
async function pieza(r) {
  const c = await caches.open(NUCLEO);
  const guardada = await c.match(r);
  if (guardada) return guardada;
  try { return await fetch(r); } catch (x) { const otra = await c.match(r, { ignoreSearch: true }); if (otra) return otra; throw x; }
}
