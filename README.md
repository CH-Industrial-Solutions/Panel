# J.A.R.V.I.S. Live Cockpit

Organizador de escritorio **en vivo y en una sola pantalla (`100vh`)** donde casi todos los elementos están animados a 60 fps seguros para GPU, con cambio instantáneo entre **AZUL** y **ROJO**. Listo para Windows y **GitHub / GitHub Pages**.

## Qué se mueve en pantalla

- **Radar · Red** con barrido circular continuo y objetivos pulsantes.
- **Enlace Global** con globo terráqueo 3D wireframe girando y satélites en órbita.
- **Carrusel orbital interactivo** con múltiples anillos concéntricos contrarrotatorios. Usa `← / →`, los botones `◀ / ▶`, o haz clic en el **Índice (`06`)** para girarlo suavemente.
- **Onda de actividad en vivo** en el panel `02`.
- **Espectro de voz reactivo** (se intensifica al hablar J.A.R.V.I.S.).
- **Flujo de datos hexadecimal** actualizándose en tiempo real.
- **Reloj digital y medidores circulares (`01`)** actualizados con datos reales (notas, memoria JS cuando el navegador la expone, accesos y batería).

## Cómo ejecutarlo en Windows

1. Descomprime `Worksp-JARVIS-Live.zip`.
2. Haz doble clic en `ejecutar_local.bat` (o en `abrir_panel.vbs` para modo ventana de escritorio con icono J.A.R.V.I.S.).

## Atajos de teclado

- `←` / `→` : Girar el carrusel orbital
- `Enter` : Abrir el atajo seleccionado
- `Espacio` : Escuchar a J.A.R.V.I.S.
- `A` : Abrir ventana de `APPS` (Notas, Correos, Álbum, Calculadora, Respaldo JSON)
- `T` : Cambiar entre tema **AZUL** y **ROJO**
- `Esc` : Cerrar modales

## Cómo subirlo a GitHub

```bash
git init
git add .
git commit -m "J.A.R.V.I.S. Live Cockpit"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/jarvis-live.git
git push -u origin main
```

Para activarlo en **GitHub Pages**: **Settings → Pages → Deploy from a branch → `main` / `(root)`**.
