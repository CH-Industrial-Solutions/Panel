# J.A.R.V.I.S. Live Cockpit

Organizador de escritorio en una sola pantalla con estilo **J.A.R.V.I.S.**: núcleo molecular animado, carrusel orbital de enlaces, reloj circular, calendario del mes, dock inferior y cambio instantáneo entre **AZUL** y **ROJO**.
Funciona abriendo `index.html` en Microsoft Edge o Chrome: **no necesita Python, servidor ni voz**.

## Qué hay en pantalla

- **01 Tiempo local**: reloj circular con segundero, fecha y avance de notas, accesos y batería.
- **Calendario del mes** arriba del núcleo, con el día de hoy resaltado.
- **Núcleo de asistencia**: esfera molecular 3D que gira sola; arrástrala para girarla y haz clic para que J.A.R.V.I.S. responda con una frase (de `frases.js`).
- **Carrusel orbital** con tus enlaces alrededor del núcleo (`←` / `→`, clic o el Índice `06`).
- **Barra de órdenes** con sugerencias mientras escribes (`Ctrl+K`). Las respuestas de J.A.R.V.I.S. son por texto.
- **Dock inferior**: APPS, ÁLBUM, ENLACES, INFORME, TEMA y PANTALLA COMPLETA.
- **Informe**: enlaces por tipo, notas pendientes, enlaces sin dirección y estado de la carpeta de enlaces.
- Al pasar el cursor por un enlace aparece su **nombre encima** (útil cuando el botón solo muestra el logo).

## Carpeta de enlaces (Enlaces.txt)

1. Pulsa **ELEGIR CARPETA DE ENLACES** (arriba a la derecha) o **ENLACES** en el dock.
2. Elige una carpeta. Ahí se guardan, y se actualizan solos con cada cambio:
   - `Enlaces.txt`: todos tus enlaces, uno por línea: `NOMBRE | TIPO | DIRECCIÓN`.
   - `Enlaces.csv`: la misma lista para abrirla en Excel.
3. Puedes editar `Enlaces.txt` a mano: al abrir el panel (o reconectar la carpeta) se cargan sus enlaces.

El navegador recuerda la carpeta; si pide permiso de nuevo, el botón dice **RECONECTAR CARPETA** y basta un clic.
Los logos de los botones se guardan en el navegador (no en el txt).

## Órdenes

| Orden | Qué hace |
|---|---|
| `abre YouTube` o solo `youtube` | Abre un enlace por su nombre |
| `nota revisar pedidos` | Guarda una nota |
| `buscar clima Monterrey` | Busca en Google |
| `youtube música` | Busca en YouTube |
| `informe` · `notas` · `album` · `calculadora` | Abre esa ventana |
| `carpeta` | Elige la carpeta de enlaces |
| `pantalla completa` | Entra o sale de pantalla completa |
| `tema rojo` / `tema azul` | Cambia el color |
| `hora` · `ayuda` | Hora y fecha · lista de órdenes |

## Atajos de teclado

- `←` / `→`: girar el carrusel · `Enter`: abrir el enlace seleccionado
- `Ctrl+K`: barra de órdenes (`↑` `↓` para elegir sugerencia, `Tab` para completar)
- `Espacio`: frase de J.A.R.V.I.S. · `A`: APPS · `I`: informe · `F`: pantalla completa · `T`: tema · `Esc`: cerrar

## Cómo abrirlo en Windows

Doble clic en `abrir_panel.vbs` (ventana de escritorio con ícono J.A.R.V.I.S.) o en `index.html`.
