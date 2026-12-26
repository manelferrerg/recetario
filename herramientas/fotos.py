#!/usr/bin/env python3
"""Prepara las imágenes de las recetas.

  python3 herramientas/fotos.py                         todos los dibujos de «dibujos»
  python3 herramientas/fotos.py <receta> <foto>         una foto, recortada por el centro
  python3 herramientas/fotos.py <receta> <foto> 0.5 0.4 lo mismo, con el plato en ese punto (0 a 1)

De cada receta salen dos archivos en «imagenes»: <receta>.jpg (1200 x 800) y <receta>-mini.jpg
(240 x 240). La foto se endereza y se guarda sin datos ocultos: ni lugar, ni fecha, ni cámara.
Necesita Pillow y, para los dibujos, Playwright con Chromium.
"""
import io
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

RAIZ = Path(__file__).resolve().parent.parent
ANCHO, ALTO, MINI = 1200, 800, 240


def recorta(im, proporcion, x=0.5, y=0.5):
    w, h = im.size
    if w / h > proporcion:
        nw, nh = round(h * proporcion), h
    else:
        nw, nh = w, round(w / proporcion)
    izq = min(max(0, round(w * x - nw / 2)), w - nw)
    arr = min(max(0, round(h * y - nh / 2)), h - nh)
    return im.crop((izq, arr, izq + nw, arr + nh))


def guarda(im, receta, x=0.5, y=0.5):
    destino = RAIZ / 'imagenes'
    destino.mkdir(exist_ok=True)
    grande = recorta(im, ANCHO / ALTO, x, y).resize((ANCHO, ALTO), Image.LANCZOS)
    mini = recorta(im, 1, x, y).resize((MINI, MINI), Image.LANCZOS)
    # Una imagen nueva, solo con los colores: así no viaja ningún dato oculto.
    for nombre, foto, calidad in ((f'{receta}.jpg', grande, 82), (f'{receta}-mini.jpg', mini, 82)):
        limpia = Image.new('RGB', foto.size)
        limpia.paste(foto)
        limpia.save(destino / nombre, 'JPEG', quality=calidad, progressive=True, optimize=True)
    print(f'✓ {receta}: {(destino / f"{receta}.jpg").stat().st_size // 1024} KB')


def foto(receta, archivo, x=0.5, y=0.5):
    if not (RAIZ / 'datos' / 'recetas' / f'{receta}.json').exists():
        sys.exit(f'✗ No existe la receta «{receta}»')
    im = Image.open(archivo)
    perfil = im.info.get('icc_profile')
    im = ImageOps.exif_transpose(im).convert('RGB')
    if perfil:
        try:
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(perfil)), ImageCms.createProfile('sRGB'))
        except ImageCms.PyCMSError:
            pass
    if min(im.size[0] / ANCHO, im.size[1] / ALTO) < 0.95:
        print(f'! La foto es pequeña ({im.size[0]} x {im.size[1]}): puede verse borrosa')
    guarda(im, receta, x, y)


def dibujos():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        pagina = navegador.new_page(viewport={'width': ANCHO, 'height': ALTO}, device_scale_factor=2)
        for f in sorted((RAIZ / 'dibujos').glob('*.svg')):
            pagina.set_content('<style>*{margin:0}svg{display:block}</style>' + f.read_text('utf-8'))
            guarda(Image.open(io.BytesIO(pagina.screenshot())).convert('RGB'), f.stem)
        navegador.close()


if len(sys.argv) == 1:
    dibujos()
elif len(sys.argv) in (3, 5):
    foto(sys.argv[1], sys.argv[2], *(float(v) for v in sys.argv[3:]))
else:
    sys.exit(__doc__)
