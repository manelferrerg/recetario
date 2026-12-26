// Hace el PDF de una receta en el propio móvil, en una sola hoja A4. Se usa desde el icono del iPhone,
// donde no se puede imprimir directamente. No necesita nada de fuera: usa las letras propias de los PDF.
(() => {
  const N = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,350,556,350,222,556,333,1000,556,556,333,1000,667,333,1000,350,611,350,350,222,222,333,333,350,556,1000,333,1000,500,333,944,350,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
  const B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
  const ESP = { '\u2018': 145, '\u2019': 146, '\u201c': 147, '\u201d': 148, '\u2022': 149, '\u2013': 150, '\u2014': 151, '\u2026': 133, '\u20ac': 128, '\u0153': 156, '\u0152': 140 };
  const codigo = (c) => { const k = c.charCodeAt(0); return ESP[c] || (k < 256 ? k : c === '\u2212' ? 45 : 63); };
  const ancho = (t, neg, pt) => { let s = 0; for (const c of t) s += (neg ? B : N)[codigo(c) - 32] || 0; return s * pt / 1000; };
  const texto = (t) => [...t].map((c) => { const k = codigo(c); return k === 40 || k === 41 || k === 92 ? '\\' + String.fromCharCode(k) : String.fromCharCode(k); }).join('');

  // Parte un párrafo con trozos normales y en negrita en líneas de un ancho dado.
  function lineas(trozos, w, pt) {
    const out = [[]];
    let x = 0;
    for (const [t, neg, col] of trozos) {
      for (const pal of t.replace(/\u00a0/g, '\u0001').match(/[^ ]+ ?| /g) || []) {
        const p = pal.replace(/\u0001/g, ' ');
        const a = ancho(p.trimEnd(), neg, pt);
        if (x + a > w && x > 0) { out.push([]); x = 0; }
        out.at(-1).push([p, neg, col, x]);
        x += ancho(p, neg, pt);
      }
    }
    return out;
  }

  const TINTA = '.07 .07 .07', MAG = '.65 .17 .38', GRIS = '.36 .36 .39', VERDE = '.25 .41 .12';
  const W = 595.28, H = 841.89, M = 36;

  function componer(h, pt) {
    const o = [];
    const inter = 1.3;
    const parr = (trozos, x, y, w, tam = pt, tras = 0.35) => {
      for (const l of lineas(trozos, w, tam)) {
        y -= tam * inter;
        for (const [t, neg, col, dx] of l) o.push(`BT ${col || TINTA} rg /${neg ? 'B' : 'N'} ${tam.toFixed(2)} Tf ${(x + dx).toFixed(2)} ${y.toFixed(2)} Td (${texto(t)}) Tj ET`);
      }
      return y - tam * tras;
    };
    let y = H - M + 4;
    y = parr([[h.nombre, true]], M, y, W - 2 * M, pt * 1.95, 0.05);
    y = parr([[h.meta, false, GRIS]], M, y, W - 2 * M);
    const arriba = y;
    y = parr([['Alérgenos: ', true, MAG], [`${h.alergenos}.`, false], ...(h.trazas ? [[' Posibles trazas: ', true, MAG], [`${h.trazas}.`, false]] : []), ...(h.otras ? [[' Otras alergias: ', true, MAG], [`${h.otras}.`, false]] : [])], M + 7, y - 2, W - 2 * M - 14);
    o.unshift(`.77 .21 .44 RG 1 w ${M} ${(y - 1).toFixed(2)} ${W - 2 * M} ${(arriba - y + 1).toFixed(2)} re S`);
    y -= pt * 0.6;
    const c1 = 176, x2 = M + c1 + 18, c2 = W - M - x2;
    let a = y, b = y;
    const tit = (t, x, yy, w) => parr([[t, true, MAG]], x, yy - pt * 0.25, w, pt * 1.18, 0.12);
    for (const p of h.partes) {
      a = tit(p.titulo || 'Ingredientes', M, a, c1);
      for (const l of p.lineas) a = parr([[l, false]], M, a, c1, pt, 0.2);
    }
    a = tit('Herramientas', M, a, c1);
    a = parr([[`${h.utensilios}.`, false]], M, a, c1);
    b = tit('Preparación', x2, b, c2);
    if (h.horno) b = parr([[h.horno, false, GRIS]], x2, b, c2);
    h.pasos.forEach((p, i) => {
      o.push(`BT ${MAG} rg /B ${pt.toFixed(2)} Tf ${x2} ${(b - pt * inter).toFixed(2)} Td (${i + 1}.) Tj ET`);
      b = parr([[`${p.titulo}. `, true], [`${p.texto} `, false], ...(p.punto ? [[`En su punto: ${p.punto}`, false, VERDE]] : [])], x2 + pt * 1.5, b, c2 - pt * 1.5);
    });
    b = tit('Conservación', x2, b, c2);
    b = parr([[h.conservacion, false]], x2, b, c2);
    return { flujo: o.join('\n'), fondo: Math.min(a, b) };
  }

  window.hacerPDF = (h) => {
    let pt = 11, r;
    do { r = componer(h, pt); pt -= 0.2; } while (r.fondo < M && pt > 5.6);
    const obj = [
      '<< /Type /Catalog /Pages 2 0 R /Lang (es) >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /N 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Length ${r.flujo.length} >>\nstream\n${r.flujo}\nendstream`,
      `<< /Title (${texto(h.nombre)}) /Creator (Recetario) >>`
    ];
    let s = '%PDF-1.4\n';
    const pos = obj.map((t, i) => { const p = s.length; s += `${i + 1} 0 obj\n${t}\nendobj\n`; return p; });
    const x = s.length;
    s += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${x}\n%%EOF`;
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  };
})();
