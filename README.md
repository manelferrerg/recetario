# Recetario

Recetas para cocinar en casa: cantidades que se ajustan a las raciones, lista de la compra, avisos de alérgenos y un modo cocina para el móvil.

Es una web estática, sin anuncios, sin registro y sin cookies, que también funciona sin conexión. La comunicación por voz se realiza con el asistente; no forma parte de la interfaz de la web.

- Cada receta es un archivo de `datos/recetas`.
- Los datos editables están en `datos/`; el diseño y la lógica, en `diseno/` y `web/`.
- La web se genera con `node herramientas/construir.mjs`. No edites a mano los archivos generados.
- Las comprobaciones automatizadas están en `python3 herramientas/probar.py` (requiere Playwright y su navegador Chromium).
- Las normas de trabajo y arquitectura están en `NORMAS.md`.
- La documentación histórica se organiza en `base de conocimiento/`.

**Importante:** ningún cambio se aplica ni se publica sin que el dueño haya revisado y aprobado la propuesta concreta.
