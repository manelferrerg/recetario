// Lo que comparten la web y el generador: textos fijos y la fila de una receta en las listas.

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Para buscar sin acentos ni mayúsculas.
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f·’']/g, '').toLowerCase();

export const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };
export const ESTADO = { probada: 'Probada', 'por-probar': 'Por probar' };
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const ESTACIONES = { primavera: [3, 4, 5], verano: [6, 7, 8], otono: [9, 10, 11], invierno: [12, 1, 2] };

export const fechaLarga = (iso) => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };

// «de noviembre a febrero»
export function textoTemporada(meses) {
  if (!meses || !meses.length || meses.length === 12) return 'Todo el año';
  const s = new Set(meses);
  const ini = meses.find((m) => !s.has(m === 1 ? 12 : m - 1));
  let fin = ini;
  while (s.has(fin === 12 ? 1 : fin + 1)) fin = fin === 12 ? 1 : fin + 1;
  return ini === fin ? MESES[ini - 1] : `de ${MESES[ini - 1]} a ${MESES[fin - 1]}`;
}

const icn = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

export function fila(r, base, tiempo, nota = '') {
  const lang = r.idioma ? ` lang="${r.idioma}"` : '';
  return `<li class="fila" data-slug="${r.slug}"><a class="fila-enl" href="${base}recetas/${r.slug}/" data-ficha="${r.slug}">`
    + `<img src="${base}imagenes/${r.slug}-mini.jpg" width="96" height="96" alt="" loading="lazy" decoding="async">`
    + `<span class="fila-tx"><span class="fila-n"${lang}>${esc(r.nombre)}</span>`
    + `<span class="fila-d">${tiempo(r.tiempo)}${r.previo ? ` + ${esc(r.previo)}` : ''} · ${DIFICULTAD[r.dificultad]}${r.estado === 'probada' ? ' · Probada' : ''}</span>${nota}</span></a>`
    + `<button type="button" class="ico fav" data-fav="${r.slug}" aria-pressed="false" aria-label="Favorita: ${esc(r.nombre)}">${icn('corazon')}</button></li>`;
}
