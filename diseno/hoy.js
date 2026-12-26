// El plato y el consejo del día. Cambian a las 7:00 con la hora del móvil y no se repiten
// hasta que han salido todos. No guarda nada: repasa los días desde el primero y elige
// siempre lo que hace más tiempo que no sale, así que en todos los móviles sale lo mismo.

const DIA = 86400000;

export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// El «día» del recetario empieza a las 7:00.
export function diaRecetario(ahora = new Date()) {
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
export function elegirDelDia(lista, hoy, inicio) {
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
