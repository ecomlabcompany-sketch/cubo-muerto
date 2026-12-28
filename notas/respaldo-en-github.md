---
name: respaldo-en-github
description: "Desde el 2026-12-27 el juego usa git con repositorio público en GitHub: al terminar cada cambio, guardar y subir sin que lo pida"
metadata:
  node_type: memory
  type: feedback
  originSessionId: acfe8eac-fab0-4d38-b54e-16b34c628ab2
  modified: 2026-12-28T02:19:38.937Z
---

Desde el 2026-12-27 la carpeta del juego usa git (rama `main`), con copia en https://github.com/ecomlabcompany-sketch/cubo-muerto (**público**, lo eligió así).

**Al terminar cada cambio, hacer commit y push sin que lo pida.** Puede que trabaje desde otro PC: hacer `git pull` antes de empezar.

**Puntos de retorno** (pidió el 2026-12-27 poder deshacer si algo queda mal): antes de empezar un cambio, etiqueta anotada `retorno-AAAA-MM-DD` (con `-2`, `-3` si ya existe) sobre el último commit, y subirla. El primero es `retorno-2026-12-27`. Para volver, sin reescribir el historial ni forzar el push: `git restore --source=<etiqueta> --staged --worktree :/`, commit y push. Antes, revisar que no haya cambios sin guardar, porque se perderían.

**Correo oculto** (lo pidió el 2026-12-27): el proyecto firma con la dirección `noreply` de GitHub, puesta solo en su `.git/config`. En otro PC hay que ponerla otra vez (el comando está en `notas/LEEME.md`). Los guardados anteriores a ese cambio siguen mostrando el correo; no se reescribió el historial.

**Why:** quiere copia de seguridad continua y respondió «hazlo tú» a cuándo subir.

**How to apply:** antes del commit, copiar las notas nuevas o cambiadas de esta memoria a `notas/` del proyecto. Como es público, dejar fuera `user-equipo-y-forma-de-trabajo.md` y su línea del índice, cambiar `C:\Users\...\CEREBRO\` por `CEREBRO\` y no subir datos personales ni claves. No borrar `notas/LEEME.md` (guía para otro PC). Con dos sesiones a la vez, subir solo lo propio. Ver [[comprobar-que-nada-mas-cambio]].
