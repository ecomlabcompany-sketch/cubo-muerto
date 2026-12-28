# Notas y copia de seguridad

Esta carpeta guarda las decisiones de diseño del juego. El índice está en [MEMORY.md](MEMORY.md).

## Trabajar desde otro computador

Se necesita [Git](https://git-scm.com/downloads). Para solo jugar, basta con abrir `dist/CUBO-MUERTO.html`. Para hacer cambios, también [Node.js](https://nodejs.org).

La primera vez:

```powershell
git clone https://github.com/ecomlabcompany-sketch/cubo-muerto.git
```

```powershell
cd cubo-muerto
```

```powershell
npm install
```

Antes de empezar a trabajar, traer lo último:

```powershell
git pull
```

Al terminar un cambio, guardar y subir:

```powershell
git add -A
```

```powershell
git commit -m "Qué se cambió"
```

```powershell
git push
```

No trabajar en los dos computadores a la vez sin subir y traer antes: los cambios pueden chocar.
