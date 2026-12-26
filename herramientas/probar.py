#!/usr/bin/env python3
"""Prueba la web entera en tamaño iPhone antes de publicarla.

  python3 herramientas/probar.py             la que hay en esta carpeta
  python3 herramientas/probar.py <dirección> una ya publicada

Comprueba menús, fichas, raciones (2, 5 y 10), lista de la compra, buscador, modo cocina,
temporizadores, icono, sin conexión, puesta al día, impresión y privacidad. Necesita Playwright.
"""
import base64
import functools
import http.server
import json
import re
import sys
import threading
import time
from pathlib import Path
from urllib.parse import unquote

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
SITIO = json.loads((RAIZ / 'datos/sitio.json').read_text('utf-8'))
BASE = SITIO['base']
RECETAS = {p.stem: json.loads(p.read_text('utf-8')) for p in sorted((RAIZ / 'datos/recetas').glob('*.json'))}
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1'
fallos, hechas = [], 0
version_falsa = None


class Servidor(http.server.SimpleHTTPRequestHandler):
    """Sirve la carpeta como lo hace GitHub Pages: con su dirección base y su página 404."""

    def translate_path(self, ruta):
        ruta = unquote(ruta.split('?')[0].split('#')[0])
        if not ruta.startswith(BASE):
            return str(RAIZ / '__no__')
        return str(RAIZ / ruta[len(BASE):])

    def do_GET(self):
        if version_falsa and self.path.startswith(BASE + 'version.json'):
            cuerpo = json.dumps({'version': version_falsa}).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.end_headers()
            self.wfile.write(cuerpo)
            return
        super().do_GET()

    def send_error(self, codigo, *_):
        cuerpo = (RAIZ / '404.html').read_bytes()
        self.send_response(codigo)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(cuerpo)

    def log_message(self, *_):
        pass


def prueba(nombre, bien, detalle=''):
    global hechas
    hechas += 1
    if not bien:
        fallos.append(f'{nombre}{": " + str(detalle) if detalle != "" else ""}')
        print(f'  ✗ {nombre} {detalle}')


def titulo(t):
    print(f'· {t}')


def espera(pg, codigo, seg=6):
    fin = time.time() + seg
    while time.time() < fin:
        if pg.evaluate(codigo):
            return True
        pg.wait_for_timeout(60)
    return False


def main():
    global version_falsa
    if len(sys.argv) > 1:
        U = sys.argv[1].rstrip('/') + '/'
    else:
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Servidor, directory=str(RAIZ)))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        U = f'http://127.0.0.1:{srv.server_port}{BASE}'
    local = '127.0.0.1' in U
    errores = []

    with sync_playwright() as p:
        nav = p.chromium.launch()

        def contexto(ancho=390, alto=844, movil=True, **mas):
            cx = nav.new_context(viewport={'width': ancho, 'height': alto}, is_mobile=movil, has_touch=movil,
                                 user_agent=IPHONE if movil else None, locale='es-ES', timezone_id='Europe/Madrid',
                                 service_workers=mas.pop('sw', 'block'), **mas)
            cx.on('weberror', lambda e: errores.append(str(e.error)))
            cx.on('console', lambda m: errores.append(m.text) if m.type == 'error' and 'net::ERR' not in m.text else None)
            return cx

        def sin_desborde(pg):
            return pg.evaluate('document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll("dialog[open] .v-cuerpo,dialog[open] .k-cuerpo")].every(x=>x.scrollWidth<=x.clientWidth+1)')

        titulo('Portada y menús')
        cx = contexto()
        pg = cx.new_page()
        pg.goto(U)
        pg.wait_for_timeout(400)
        prueba('todo plegado al abrir', pg.locator('.sec.abierta,.grp.abierto').count() == 0)
        prueba('cinco barras con icono, número y flecha', pg.evaluate('[...document.querySelectorAll(".pbtn")].filter(b=>b.querySelector("svg")&&b.querySelector(".n")&&b.querySelector(".chev")).length') == 5)
        prueba('los números cuadran', pg.evaluate('[...document.querySelectorAll(".sec,.grp")].every(s=>Number(s.querySelector(".n").textContent)===s.querySelectorAll(".fila").length)'))
        prueba('suman todas las recetas', pg.evaluate('[...document.querySelectorAll(".pbtn .n")].reduce((a,x)=>a+Number(x.textContent),0)') == len(RECETAS))
        prueba('tarjeta «Hoy» con plato y consejo', pg.locator('#hoy .hoy-n').count() == 1 and pg.locator('#hoy .hoy-consejo b').count() == 1)
        pg.click('[data-h=desplegar]')
        prueba('Desplegar abre todo', pg.locator('.sec:not(.abierta),.grp:not(.abierto)').count() == 0)
        pg.wait_for_timeout(350)
        prueba('no se sale de la pantalla', sin_desborde(pg))
        pg.click('[data-h=plegar]')
        prueba('Plegar cierra todo', pg.locator('.sec.abierta,.grp.abierto').count() == 0)

        titulo('Fichas')
        for s, r in RECETAS.items():
            resp = pg.goto(f'{U}recetas/{s}/')
            prueba(f'{s}: página propia', resp.status == 200 and pg.locator('h1.f-tit').inner_text() == r['nombre'])
            prueba(f'{s}: datos para los buscadores', pg.evaluate('JSON.parse(document.querySelector("script[type=\'application/ld+json\']").textContent)["@type"]') == 'Recipe')
            prueba(f'{s}: dirección canónica', pg.get_attribute('link[rel=canonical]', 'href') == f"{SITIO['direccion']}recetas/{s}/")
            prueba(f'{s}: no se sale de la pantalla', sin_desborde(pg))
            prueba(f'{s}: imagen cargada', pg.evaluate('(async()=>{const i=document.querySelector(".f-img img");await i.decode();return i.naturalWidth})()') == 1200)
            base = r['raciones']['base']
            for n in (2, 5, 10):
                for _ in range(60):
                    v = int(pg.inner_text('.raciones output b'))
                    if v == n:
                        break
                    pg.click('.raciones [data-h=mas]' if v < n else '.raciones [data-h=menos]')
                malas = pg.evaluate("""() => [...document.querySelectorAll('.ings [data-i]')].filter(li => {
                  const q = li.querySelector('.q').textContent, t = JSON.parse(document.querySelector('.f-json').textContent).ingredientes.find(i => i.id === li.dataset.i);
                  return !/^(una pizca$|\\d)/.test(q) || (t.unidad === 'ud' && !/^\\d+$/.test(q.trim()));
                }).map(li => li.textContent)""")
                prueba(f'{s}: piezas enteras para {n}', not malas, malas)
                prueba(f'{s}: aviso al cambiar raciones ({n})', pg.is_visible('.escala') == (n != base))
                prueba(f'{s}: pasos al día ({n})', pg.evaluate("[...document.querySelectorAll('.pasos .q')].every(q=>q.textContent.trim()&&!/NaN|undefined/.test(q.textContent))"))
        r5 = RECETAS['lentejas-estofadas'] if 'lentejas-estofadas' in RECETAS else None
        if r5:
            pg.goto(f'{U}recetas/lentejas-estofadas/')
            for _ in range(3):
                pg.click('.raciones [data-h=menos]')
            q = pg.inner_text('.ings [data-i] >> nth=0')
            prueba('400 g para 5 son 160 g para 2', q.startswith('160'), q)

        titulo('Ventanas y botón de volver')
        pg.goto(U)
        pg.wait_for_timeout(300)
        pg.click('.pbtn >> nth=1')
        pg.wait_for_timeout(300)
        pg.click('.sec.abierta .gname >> nth=3')
        pg.wait_for_timeout(300)
        abierto = pg.evaluate('[...document.querySelectorAll(".abierta,.abierto")].length')
        slug = pg.get_attribute('.grp.abierto [data-ficha] >> nth=0', 'data-ficha')
        pg.click('.grp.abierto [data-ficha] >> nth=0')
        prueba('la ficha se abre en ventana', espera(pg, 'document.querySelector("#v-ficha[open] .ficha")!==null'))
        prueba('con enlace propio', pg.url == f'{U}recetas/{slug}/', pg.url)
        pg.go_back()
        prueba('volver la cierra', espera(pg, '!document.querySelector("dialog[open]")') and pg.url == U)
        prueba('el menú sigue como estaba', pg.evaluate('[...document.querySelectorAll(".abierta,.abierto")].length') == abierto)
        pg.click('.grp.abierto [data-ficha] >> nth=0')
        espera(pg, 'document.querySelector("#v-ficha[open] .ficha")!==null')
        pg.click('#v-ficha [data-h=a-la-lista]')
        pg.click('.toast button')
        prueba('otra ventana encima', espera(pg, 'document.querySelector("#v-compra[open]")!==null'))
        pg.keyboard.press('Escape')
        prueba('Escape cierra solo la de arriba', espera(pg, '!document.querySelector("#v-compra[open]")&&document.querySelector("#v-ficha[open]")!==null'))
        pg.click('#v-ficha .v-cab [data-h=cerrar]')
        prueba('la X cierra', espera(pg, '!document.querySelector("dialog[open]")') and pg.url == U)

        titulo('Buscador y filtros')
        for palabra in ('limon', 'LIMÓN', 'pinyons', 'calabaza ajo'):
            pg.fill('#q', palabra)
            n = pg.locator('#resultados .fila').count()
            prueba(f'encuentra «{palabra}»', n > 0)
        a = pg.fill('#q', 'limon') or pg.locator('#resultados .fila').count()
        b = pg.fill('#q', 'limón') or pg.locator('#resultados .fila').count()
        prueba('da igual con acento o sin él', a == b)
        pg.click('[data-h=limpiar]')
        pg.click('[data-h=filtros]')

        def ven():
            return set(pg.evaluate('[...document.querySelectorAll("#resultados [data-ficha]")].map(a=>a.dataset.ficha)'))
        for boton, campo in (('gluten', 'sinGluten'), ('lactosa', 'sinLactosa'), ('vispera', 'vispera')):
            pg.click(f'[data-filtro={boton}]')
            prueba(f'filtro {boton}', ven() == {s for s, r in RECETAS.items() if r.get(campo)}, ven())
            pg.click(f'[data-filtro={boton}]')
        for al in ('leche', 'gluten', 'huevo', 'frutos-de-cascara'):
            pg.select_option('[data-sel=sin]', al)
            prueba(f'oculta {al}', ven() == {s for s, r in RECETAS.items() if al not in [x['id'] for x in r['alergenos']['lleva']]})
        pg.select_option('[data-sel=sin]', '')
        pg.select_option('[data-sel=tiempo]', '60')
        prueba('filtro de tiempo', ven() == {s for s, r in RECETAS.items() if r['tiempo']['total'] <= 60})
        pg.click('[data-h=limpiar]')

        titulo('Lista de la compra')
        pg.evaluate('localStorage.clear()')
        for s in list(RECETAS)[:3]:
            pg.goto(f'{U}recetas/{s}/')
            pg.click('[data-h=a-la-lista]')
        pg.goto(U)
        pg.wait_for_timeout(200)
        prueba('cuenta las recetas de la lista', pg.inner_text('#n-compra') == '3')
        pg.click('[data-h=compra]')
        claves = pg.evaluate('[...document.querySelectorAll("#v-compra [data-c]")].map(x=>x.dataset.c)')
        prueba('no repite ingredientes', len(claves) == len(set(claves)) and len(claves) > 5)
        prueba('va por secciones', pg.locator('#v-compra .c-sec h3').count() >= 3)
        prueba('oculta lo que siempre hay en casa', pg.locator('#v-compra .pliega').count() == 1)
        pg.fill('#v-compra .suelto input', 'Servilletas')
        pg.keyboard.press('Enter')
        prueba('admite cosas sueltas', 'Servilletas' in pg.inner_text('#v-compra'))
        primera = pg.locator('#v-compra .c-sec [data-c]').first
        texto_primera = primera.evaluate('x=>x.nextElementSibling.firstChild.textContent.trim()')
        primera.check()
        enlace = unquote(pg.get_attribute('#v-compra a.btn.pri', 'href'))
        prueba('el mensaje lleva la lista', 'Lista de la compra' in enlace and 'Servilletas' in enlace and '•' in enlace)
        prueba('lo marcado no se manda', texto_primera not in enlace, texto_primera)
        antes = pg.inner_text('#v-compra output')
        pg.click('#v-compra [data-h=r-mas] >> nth=0')
        prueba('cambia las raciones en la lista', int(pg.inner_text('#v-compra output >> nth=0')) == int(antes) + 1 if antes.isdigit() else True)
        prueba('no se sale de la pantalla', sin_desborde(pg))
        pg.click('#v-compra [data-h=vaciar]')
        pg.click('.toast button')
        prueba('vaciar se puede deshacer', pg.locator('#v-compra .c-rec').count() == 3)

        titulo('Favoritas y copia')
        pg.goto(U)
        pg.click('[data-h=desplegar]')
        pg.wait_for_timeout(350)
        pg.click('#menus [data-fav] >> nth=0')
        pg.reload()
        pg.wait_for_timeout(200)
        prueba('se guardan en el móvil', pg.inner_text('#n-favoritas') == '1')
        pg.click('.top [data-h=favoritas]')
        with pg.expect_download() as d:
            pg.evaluate('navigator.canShare=undefined')
            pg.click('[data-h=sacar-copia]')
        copia = Path(d.value.path()).read_bytes()
        pg.evaluate('localStorage.clear()')
        pg.goto(U)
        pg.click('.top [data-h=favoritas]')
        pg.set_input_files('#copia', {'name': 'copia.txt', 'mimeType': 'text/plain', 'buffer': copia})
        prueba('la copia se recupera', espera(pg, 'document.querySelectorAll("#v-favoritas .fila").length===1'))
        cx.close()

        titulo('Modo cocina y temporizadores')
        cx = contexto()
        cx.add_init_script("window.__pantalla=0;Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{window.__pantalla++;return{addEventListener(){},release:async()=>{window.__pantalla--}}}}})")
        pg = cx.new_page()
        s = next(x for x, r in RECETAS.items() if sum(1 for q in r['pasos'] if q.get('cronos')) > 1)
        pasos = RECETAS[s]['pasos']
        pg.goto(f'{U}recetas/{s}/')
        pg.click('[data-h=cocinar]')
        prueba('empieza por los ingredientes', 'Ten a mano' in pg.inner_text('.k-cuerpo'))
        prueba('pide que la pantalla siga encendida', espera(pg, 'window.__pantalla===1'))
        k = next(i for i, q in enumerate(pasos) if q.get('cronos'))
        for _ in range(k + 1):
            pg.click('[data-h=k-luego]')
        prueba('un paso por pantalla', pg.inner_text('.k-tit') == pasos[k]['titulo'])
        prueba('letra grande', pg.evaluate('parseFloat(getComputedStyle(document.querySelector(".k-tx")).fontSize)') >= 21)
        prueba('botones grandes', pg.evaluate('Math.min(...[...document.querySelectorAll(".k-pie .btn")].map(b=>b.offsetHeight))') >= 60)
        pg.click('.k-cuerpo [data-crono]')
        prueba('el temporizador se ve', pg.is_visible('.crono'))
        prueba('no se sale de la pantalla', sin_desborde(pg))
        pg.click('.cocina [data-h=cerrar]')
        prueba('al salir suelta la pantalla', espera(pg, 'window.__pantalla===0'))
        pg.goto(U)
        pg.wait_for_timeout(300)
        prueba('la portada ofrece seguir', pg.is_visible('.aviso-cocina'))
        prueba('el temporizador sigue', pg.is_visible('.crono'))
        pg.click('.aviso-cocina')
        prueba('vuelve al mismo paso', espera(pg, f'document.querySelector("#v-cocina[open] .k-tit")?.textContent==={json.dumps(pasos[k]["titulo"])}'))
        pg.evaluate("()=>{const c=JSON.parse(localStorage.getItem('rct.cronos'));c[0].fin=Date.now()+1500;localStorage.setItem('rct.cronos',JSON.stringify(c))}")
        pg.goto(U)
        prueba('avisa en pantalla al acabar', espera(pg, 'document.querySelector("#v-alarma[open]")!==null'))
        pg.click('[data-h=a-parar]')
        prueba('el aviso se para', pg.locator('#v-alarma[open]').count() == 0)
        cx.close()

        titulo('Con lo que tengo en casa')
        cx = contexto()
        pg = cx.new_page()
        pg.goto(U)
        pg.click('[data-h=tengo]')
        s = next(iter(RECETAS))
        for prod in pg.evaluate(f'[...new Set(RECETARIO.recetas.find(r=>r.slug==={json.dumps(s)}).compras.map(c=>c[0]))]'):
            c = pg.locator(f'#v-tengo [data-tengo="{prod}"]')
            if c.count():
                c.click()
        prueba('primero, lo que puedo hacer ya', pg.locator('#v-tengo .filas').first.locator(f'[data-ficha={s}]').count() == 1)
        prueba('no se sale de la pantalla', sin_desborde(pg))
        cx.close()

        titulo('Pantalla estrecha, letra grande y ordenador')
        for ancho, movil in ((320, True), (430, True), (820, True), (1440, False)):
            cx = contexto(ancho, 700, movil)
            pg = cx.new_page()
            pg.goto(U)
            pg.click('[data-h=desplegar]')
            pg.wait_for_timeout(300)
            prueba(f'portada a {ancho}', sin_desborde(pg))
            pg.goto(f'{U}recetas/{next(iter(RECETAS))}/')
            prueba(f'ficha a {ancho}', sin_desborde(pg))
            pg.click('[data-h=cocinar]')
            pg.click('[data-h=k-luego]')
            prueba(f'cocina a {ancho}', sin_desborde(pg))
            cx.close()

        titulo('Una receta por hoja')
        cx = contexto(1280, 860, False)
        pg = cx.new_page()
        for s in RECETAS:
            pg.goto(f'{U}recetas/{s}/')
            for _ in range(5):
                pg.click('.raciones [data-h=mas]')
            pg.evaluate("window.dispatchEvent(new Event('beforeprint'))")
            pdf = pg.pdf(prefer_css_page_size=True)
            prueba(f'{s}: imprime en una hoja', len(re.findall(rb'/Type\s*/Page[^s]', pdf)) == 1)
            letra = float(pg.evaluate("document.querySelector('#hoja .hoja').style.getPropertyValue('--letra')").replace('pt', ''))
            prueba(f'{s}: letra legible', letra >= 8, letra)
        cx.close()

        titulo('Desde el icono del iPhone')
        cx = contexto()
        cx.add_init_script("""Object.defineProperty(navigator,'standalone',{get:()=>true});window.__c=[];navigator.canShare=()=>true;
          navigator.share=async d=>{const f=d.files&&d.files[0];window.__c.push({n:f&&f.name,u:d.url,b:f&&btoa(String.fromCharCode(...new Uint8Array(await f.arrayBuffer())))})}""")
        pg = cx.new_page()
        for s in RECETAS:
            pg.goto(f'{U}recetas/{s}/')
            pg.click('[data-h=imprimir]')
            espera(pg, 'window.__c.length>0')
            f = pg.evaluate('window.__c[0]')
            pdf = base64.b64decode(f['b']) if f else b''
            prueba(f'{s}: PDF de una hoja', pdf.startswith(b'%PDF') and pdf.count(b'/Type /Page ') == 1)
        pg.click('[data-h=compartir]')
        espera(pg, 'window.__c.length>1')
        prueba('comparte el enlace propio', pg.evaluate('window.__c.at(-1).u').endswith(f'recetas/{s}/'))
        man = pg.evaluate(f'fetch("{BASE}manifest.webmanifest").then(r=>r.json())')
        prueba('icono con nombre «Recetario»', man['short_name'] == SITIO['nombre'] and man['display'] == 'standalone' and pg.get_attribute('meta[name=apple-mobile-web-app-title]', 'content') == SITIO['nombre'])
        cx.close()

        titulo('Sin conexión y al día')
        cx = contexto(sw='allow')
        pg = cx.new_page()
        pg.goto(U)
        pg.evaluate('navigator.serviceWorker.ready.then(()=>1)')
        prueba('se instala', espera(pg, 'navigator.serviceWorker.controller!==null'))
        vista, otra = list(RECETAS)[0], list(RECETAS)[-1]
        pg.goto(f'{U}recetas/{vista}/')
        pg.wait_for_timeout(500)
        cx.set_offline(True)
        pg.goto(U)
        prueba('abre la portada sin conexión', pg.locator('.pbtn').count() == 5)
        pg.goto(f'{U}recetas/{vista}/')
        prueba('abre lo ya visitado', pg.locator('.ficha').count() == 1)
        prueba('con su imagen', pg.evaluate('document.querySelector(".f-img img").decode().then(()=>true,()=>false)'))
        pg.click('[data-h=cocinar]')
        prueba('se puede cocinar sin conexión', pg.is_visible('.k-tit'))
        pg.goto(f'{U}recetas/{otra}/')
        prueba('explica lo que aún no está', 'Sin conexión' in pg.inner_text('main'))
        cx.set_offline(False)
        if local:
            pg.goto(U)
            pg.wait_for_timeout(300)
            pg.evaluate('window.__vieja=true')
            version_falsa = 'nueva'
            pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
            prueba('si hay versión nueva, se pone al día sola', espera(pg, 'window.__vieja===undefined'))
            version_falsa = None
        cx.close()

        prueba('sin errores en la consola', not errores, errores[:4])
        resp = nav.new_page().goto(U + 'esto-no-existe/')
        prueba('página 404 propia', resp.status == 404)
        nav.close()

    titulo('Privacidad')
    permitidos = {'manifest', 'schema.org', 'www.sitemaps.org', 'www.w3.org', 'wa.me', re.sub(r'^https://([^/]+)/.*', r'\1', SITIO['direccion'])}
    permitidos |= {re.sub(r'^https://([^/]+).*', r'\1', b[k]) for b in SITIO['bancosDeFotos'] for k in ('web', 'buscar', 'licencia')}
    for f in RAIZ.rglob('*'):
        if '.git' in f.parts or f.is_dir():
            continue
        if f.suffix in ('.jpg', '.png'):
            b = f.read_bytes()
            prueba(f'{f.name}: sin datos ocultos', not any(x in b for x in (b'Exif\x00', b'http://ns.adobe.com', b'photoshop', b'GPS', b'tEXt', b'iTXt', b'eXIf')))
        elif f.suffix != '.woff2':
            t = f.read_text('utf-8')
            correos = [c for c in re.findall(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', t) if not c.endswith('@users.noreply.github.com')]
            prueba(f'{f.relative_to(RAIZ)}: sin correos', not correos, correos)
            # En los dibujos solo hay coordenadas.
            prueba(f'{f.relative_to(RAIZ)}: sin teléfonos', f.suffix == '.svg' or f.name == 'dibujos.mjs' or not re.search(r'(?<![\d.\w-])(?:\+34 ?)?[679]\d{2}[ .]?\d{3}[ .]?\d{3}(?![\d.\w-])', t))
            fuera = {h for h in re.findall(r'https?://([\w.-]+)', t)} - permitidos - {'127.0.0.1', 'ns.adobe.com'}
            prueba(f'{f.relative_to(RAIZ)}: sin enlaces a otras webs', not fuera, fuera)

    print(f'\n{"✗ " + str(len(fallos)) + " fallos" if fallos else "✓ Todo bien"} · {hechas} comprobaciones')
    for x in fallos:
        print('  -', x)
    return 1 if fallos else 0


sys.exit(main())
