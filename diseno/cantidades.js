// Cantidades: redondeo, medidas caseras, textos con cantidades y lista de la compra.
// Lo usan la web (en el móvil) y el generador (al publicar), para que los números sean siempre los mismos.

const NB = '\u00a0';

export function num(n, dec = 1) {
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return String(r).replace('.', ',');
}

// Redondea a lo que se puede medir en una cocina: piezas y huevos, enteros.
export function redondear(x, unidad) {
  if (unidad === 'ud') return Math.max(1, Math.round(x));
  const paso = unidad === 'ml'
    ? (x < 10 ? 1 : x < 100 ? 5 : x < 1000 ? 10 : 50)
    : (x < 20 ? 1 : x < 100 ? 5 : x < 1000 ? 10 : 50);
  return Math.max(paso, Math.round(x / paso) * paso);
}

export function medida(n, unidad) {
  if (unidad === 'ud') return num(n, 0);
  if (n >= 1000) return num(n / 1000, 2) + NB + (unidad === 'g' ? 'kg' : 'l');
  return num(n, 1) + NB + unidad;
}

export function quebrado(x) {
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
export function calcular(ing, f = 1, k = 1) {
  const x = ing.cantidad * f * razon(k);
  if (Math.abs(f - 1) < 1e-9 && Math.abs(x - Math.round(x)) < 1e-6) return Math.round(x);
  return redondear(x, ing.unidad);
}

// Menos de un gramo no se puede pesar en casa: es una pizca.
const esPizca = (ing, f, k = 1) => ing.unidad === 'g' && ing.cantidad * f * razon(k) < 0.75;

// Medida casera de lo que se ve en la lista. Si al redondear se aleja mucho, pasa a una medida más pequeña.
export function casera(ing, f = 1) {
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
export function linea(ing, f = 1) {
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
export function textoCantidad(ing, f = 1, k = 1, modo = '') {
  const n = calcular(ing, f, k);
  const nombre = ing.unidad === 'ud' ? (n === 1 ? ing.uno : ing.varios) : (ing.corto || ing.nombre);
  const q = esPizca(ing, f, k) ? 'una pizca' : medida(n, ing.unidad);
  if (modo === 'n') return nombre;
  if (modo === 'q') return q;
  return `${q}${ing.unidad === 'ud' ? NB : ' de '}${nombre}`;
}

export const MARCA = /\{(=?)([^}*:]+)(?:\*([\d/.]+))?(?::(n|q))?\}/g;

// Cambia las marcas {id}, {id*1/3}, {id:n}, {id:q} y {=4} (4 por ración).
export function ponerCantidades(texto, porId, f, raciones, envolver = (t) => t) {
  return texto.replace(MARCA, (todo, igual, id, k, modo) => {
    if (igual) return envolver(String(Math.round(Number(id) * raciones)), { por: id });
    const ing = porId[id];
    if (!ing) throw new Error(`La marca ${todo} no corresponde a ningún ingrediente`);
    return envolver(textoCantidad(ing, f, k, modo), { id, k: k || '', modo: modo || '' });
  });
}

export function tiempo(min) {
  if (min < 60) return `${min}${NB}min`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h}${NB}h${m ? ` ${m}${NB}min` : ''}`;
}

/* ---- Lista de la compra ---- */

// Qué hay que comprar de una receta: [producto, cantidad, unidad].
export function comprasDe(ingredientes, f, productos) {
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
export function sumarCompras(listas) {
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
export function lineaCompra(prod, unidad, cantidad) {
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
