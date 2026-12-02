# Assistant OCR (Electron + Gemini)

Aplicación de escritorio para **Windows** (compatible en desarrollo con macOS y Linux) construida con **Electron + TypeScript + React**, diseñada para capturar regiones de la pantalla, pegar imágenes desde el portapapeles o abrir archivos locales y extraer texto o analizar imágenes mediante la API multimodal de **Google Gemini** (`@google/genai`).

> 📘 **[Manual de uso paso a paso (con guía visual)](./docs/MANUAL_DE_USO.md)** — Consulta aquí cómo instalar el `.exe`, configurar tu API Key, usar el widget flotante, prompts personalizados, historial y el modo oculto para videollamadas.

---

## Descarga directa para usuarios (Windows `.exe`)

Si solo quieres usar la aplicación sin instalar Node.js ni compilar código:

1. Descarga la última versión desde **[GitHub Releases](https://github.com/jostyftm/AssistantvcAI/releases/latest)**:
   - **`Assistant OCR 0.1.0.exe` (Portable):** abre la aplicación directamente con doble clic, sin instalación.
   - **`Assistant OCR Setup 0.1.0.exe` (Instalador):** instala la aplicación en Windows y crea accesos directos.
2. Si aparece la ventana de **Windows Defender SmartScreen** (*"Windows protegió su PC"*), haz clic en **Más información → Ejecutar de todas formas**.
3. Al abrir la app, entra en **Ajustes** (ícono de engranaje) y agrega tu API Key de [Google AI Studio](https://aistudio.google.com/).

Para ver cada pantalla y función explicada en detalle, revisa el **[Manual de uso](./docs/MANUAL_DE_USO.md)**.

---

## Características

- **Widget flotante por defecto (arrastrable y siempre encima):** barra compacta que se expande al capturar o pegar una imagen y permite alternar con un clic a la **ventana completa** (con historial lateral y vista dividida).
- **Modo oculto para videollamadas y capturas:** activado por defecto para que ni el widget ni el overlay de recorte aparezcan al compartir pantalla o en el selector **"Compartir una ventana"** (Meet, Zoom, Teams, Discord, OBS):
  - `setContentProtection` en Windows 10 (2004+)/11 y macOS.
  - Ventana propietaria oculta y `type: 'toolbar'` (`WS_EX_TOOLWINDOW`) en Windows para excluirlo del selector de ventanas y de `Alt+Tab`.
  - Ocultamiento en la barra de tareas (`skipTaskbar`), botón rápido de escudo en la barra y atajo global `Ctrl+Alt+H` para mostrar u ocultar la ventana al instante.
- **Captura de región de pantalla (`Ctrl+Alt+O`):** selecciona cualquier área con soporte para escalado HiDPI de Windows (100%, 125%, 150%, 200%). El atajo es personalizable en **Ajustes**.
- **Múltiples orígenes de imagen:** recorte en pantalla, portapapeles (`Ctrl+V`), selector de archivos o arrastrar y soltar (`PNG`, `JPG`, `WEBP`).
- **Modos de procesamiento con Gemini:**
  - **Texto plano:** transcripción literal respetando saltos de línea.
  - **Markdown:** conserva títulos, listas y bloques de código.
  - **Tablas:** extrae datos tabulares en formato tabla Markdown.
  - **Prompt personalizado:** usa presets rápidos o escribe tus propias instrucciones (con opción de guardar un prompt por defecto y ejecutar con `Ctrl+Enter`).
- **Modelos disponibles:** `gemini-3.8-flash` (rápido) y `gemini-3.1-pro` (alta precisión).
- **Auto-ejecución al capturar:** activa **Auto-ejecutar** en el widget o en **Ajustes** para procesar automáticamente cada captura o imagen pegada.
- **Reintentos automáticos:** ante errores temporales (`HTTP 503`, `429`, `5xx` o fallos de red) aplica backoff exponencial con un máximo de **5 intentos**.
- **Seguridad:** la API Key nunca se expone al proceso Renderer; se guarda cifrada mediante `safeStorage` (DPAPI en Windows) o mediante la variable de entorno `GEMINI_API_KEY`.
- **Historial local:** guarda y permite buscar hasta las últimas 50 extracciones.

---

## Requisitos previos

- **Node.js 20+** y **npm**
- Una **API Key de Google Gemini** ([Google AI Studio](https://aistudio.google.com/))
- **Windows 10 (versión 2004 o superior) / Windows 11** recomendado para el soporte completo de ocultamiento en videollamadas y capturas

---

## Instalación y ejecución

1. **Clonar el repositorio e instalar dependencias:**

   ```bash
   git clone https://github.com/jostyftm/AssistantvcAI.git
   cd AssistantvcAI
   npm install
   ```

2. **Configurar tu API Key de Gemini** (elige una de las dos opciones):

   - **Opción A (recomendada):** abre la app, entra a **Ajustes** (ícono de engranaje) y pega tu clave. Se almacenará cifrada localmente en tu equipo.
   - **Opción B (archivo `.env`):** copia `.env.example` a `.env` en la raíz del proyecto y agrega tu clave:

     ```bash
     cp .env.example .env
     ```

     ```env
     GEMINI_API_KEY=tu_clave_aqui
     ```

3. **Ejecutar en modo desarrollo:**

   ```bash
   npm run dev
   ```

---

## Atajos de teclado y uso rápido

| Atajo | Acción |
| --- | --- |
| `Ctrl+Alt+O` | Capturar región de pantalla (personalizable en **Ajustes**) |
| `Ctrl+Alt+H` | Mostrar u ocultar la ventana/widget al instante |
| `Ctrl+V` | Pegar imagen desde el portapapeles |
| `Ctrl+Enter` | Ejecutar el prompt personalizado sobre la imagen actual |
| `Esc` | Cancelar la selección de recorte |

- Usa el **botón de escudo** en la barra superior del widget (o en la barra de título de la ventana completa) para activar o desactivar rápidamente la visibilidad en videollamadas y capturas.
- En **Ajustes** puedes configurar la API Key, modelo y modo por defecto, prompt personalizado, atajo global, copia automática al portapapeles, auto-ejecución y opciones de privacidad.

---

## Generar ejecutable para Windows (`.exe`)

Ejecuta en **PowerShell** directamente sobre Windows (o en un runner `windows-latest` de CI):

```powershell
npm run dist:win
```

Los artefactos `x64` se generan en la carpeta `release/`:

- `Assistant OCR Setup 0.1.0.exe` — Instalador NSIS (permite elegir ruta de instalación).
- `Assistant OCR 0.1.0.exe` — Ejecutable portable (sin instalación).

> [!NOTE]
> - Si `electron-builder` muestra un error de permisos al crear enlaces simbólicos (`Cannot create symbolic link` al extraer `winCodeSign`), ejecuta PowerShell **como Administrador** o activa el **Modo para desarrolladores** en Windows.
> - Cierra cualquier instancia abierta de **Assistant OCR** antes de ejecutar `npm run dist:win` para evitar bloqueos en `release/`.

### Publicar un Release automático con GitHub Actions

El repositorio incluye el workflow [`.github/workflows/release.yml`](./.github/workflows/release.yml) que compila y publica automáticamente los ejecutables `.exe` en un runner `windows-latest`:

1. Actualiza el campo `"version"` en [`package.json`](./package.json) (por ejemplo `"0.1.0"`) y haz commit en `main`.
2. Crea y sube el tag correspondiente (`v` + versión):

   ```bash
   git tag v0.1.0
   git push origin main
   git push origin v0.1.0
   ```

3. GitHub Actions ejecutará `npm run typecheck`, `npm test`, `npm run build` y `electron-builder --win`, y publicará el Release con ambos `.exe` adjuntos. También puedes lanzar una compilación de prueba sin crear Release desde la pestaña **Actions → Release Windows → Run workflow**.

---

## Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia Vite + Electron en modo desarrollo |
| `npm run typecheck` | Valida tipos TypeScript (`Main`, `Preload` y `Renderer`) |
| `npm test` | Ejecuta las pruebas unitarias con Vitest |
| `npm run build` | Compila el código de producción en `dist/` y `dist-electron/` |
| `npm run dist:win` | Compila y empaqueta los ejecutables `.exe` para Windows |

---

## Estructura del proyecto

```text
docs/
├── MANUAL_DE_USO.md  # Manual completo para usuarios finales con guía visual
└── images/           # Capturas referenciadas por el manual
src/
├── main/             # Proceso principal de Electron, IPC, captura, almacenamiento y OCR
├── preload/          # Puente seguro contextBridge (OcrApi)
├── renderer/         # Interfaz React (widget flotante, vista completa, recorte, ajustes)
└── shared/           # Tipos compartidos entre Main, Preload y Renderer
tests/                # Pruebas unitarias (Vitest)
```

### Flujo opcional de desarrollo desde WSL2 hacia Windows

Si editas el código en WSL2 y deseas ejecutar o empaquetar Electron de forma nativa en Windows, puedes sincronizar el proyecto con PowerShell usando [`sync-win.ps1`](./sync-win.ps1) (ajustando los parámetros `-Source` y `-Target` si tu ruta en Windows es distinta):

```powershell
.\sync-win.ps1 -Source "\\wsl.localhost\Ubuntu\ruta\a\AssistantvcAI" -Target "C:\ruta\en\Windows\AssistantvcAI"
```
