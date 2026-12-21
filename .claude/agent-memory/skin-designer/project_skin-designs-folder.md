---
name: skin-designs-folder
description: Where per-game skin designs live (references/templates/games with themes/<id>/) and what each folder contains
metadata:
  type: project
---

El usuario creó `references/templates/games with themes/` (2026-12-21) para guardar los diseños de skins por juego, una subcarpeta por id (la primera, `neon-ascent/`). Cada una lleva un `README.md` (paletas, elemento × skin, forma de datos de `skins.ts`, notas) y un `preview.html` autónomo con la misma escena en 3 canvas.

**Why:** el usuario quiere comparar las skins en el navegador antes de implementarlas, junto al prototipo visual de `references/templates/`.

**How to apply:** al diseñar skins de otro juego, crea `references/templates/games with themes/<id>/` con el mismo formato; no edites el spec del juego si otra persona lo está editando: entrega el bloque de cambios en la respuesta. Ver la matriz en [[MEMORY]].
