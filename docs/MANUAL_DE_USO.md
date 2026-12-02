# Manual de uso — Assistant OCR (Electron + Gemini)

Guía paso a paso para descargar, configurar y aprovechar todas las funciones de **Assistant OCR** en Windows.

---

## Índice de contenidos

- [1. Descarga e instalación en Windows (.exe)](#1-descarga-e-instalación-en-windows-exe)
- [2. Configuración inicial: API Key de Google Gemini](#2-configuración-inicial-api-key-de-google-gemini)
- [3. El widget flotante (barra compacta)](#3-el-widget-flotante-barra-compacta)
- [4. Cómo capturar y extraer texto (OCR)](#4-cómo-capturar-y-extraer-texto-ocr)
- [5. Prompt personalizado y presets rápidos](#5-prompt-personalizado-y-presets-rápidos)
- [6. Modo oculto para videollamadas y capturas](#6-modo-oculto-para-videollamadas-y-capturas)
- [7. Ventana completa e historial](#7-ventana-completa-e-historial)
- [8. Ajustes avanzados y solución de problemas](#8-ajustes-avanzados-y-solución-de-problemas)

---

## 1. Descarga e instalación en Windows (.exe)

1. Ve a la página de **Releases** del repositorio y descarga la versión más reciente:
   - **`Assistant OCR 0.1.0.exe` (Portable):** se ejecuta directamente con doble clic, sin instalar nada.
   - **`Assistant OCR Setup 0.1.0.exe` (Instalador):** instala la aplicación en tu equipo (permite elegir carpeta de destino) y crea accesos directos.
2. Al ejecutarlo por primera vez, es posible que **Windows Defender SmartScreen** muestre el aviso *"Windows protegió su PC"* (por no tener firma digital comercial).
3. Haz clic en **Más información** y luego en **Ejecutar de todas formas**.

![Aviso de Windows SmartScreen](./images/01-smartscreen-windows.png)

---

## 2. Configuración inicial: API Key de Google Gemini

Para que la aplicación pueda leer texto o analizar imágenes, necesita tu propia clave de **Google Gemini**:

1. Obtén una API Key en [Google AI Studio](https://aistudio.google.com/).
2. En la barra flotante de **Assistant OCR**, haz clic en el ícono de **Ajustes** (engranaje).
3. En el campo **Gemini API Key**, pega tu clave (el campo oculta los caracteres con `••••`) y haz clic en **Guardar cambios**.
   - La clave se almacena cifrada localmente en Windows mediante `safeStorage` (DPAPI) y nunca se expone a la interfaz web.
   - Alternativamente, si ejecutas desde código fuente, puedes definir `GEMINI_API_KEY` en un archivo `.env`.

![Configuración de API Key en Ajustes](./images/02-ajustes-api-key.png)

---

## 3. El widget flotante (barra compacta)

Al abrir **Assistant OCR**, aparece una barra compacta flotante en la esquina superior derecha, siempre visible encima de tus demás ventanas.

De izquierda a derecha, sus controles son:

| Control | Función |
| --- | --- |
| **Ícono de agarre (`⋮⋮ OCR`)** | Permite arrastrar y mover la barra a cualquier lugar de la pantalla (incluso entre varios monitores). |
| **Capturar** | Inicia el recorte de una región de la pantalla (también con `Ctrl+Alt+O`). |
| **Pegar (`📋`)** | Toma la imagen que tengas en el portapapeles (`Ctrl+V`). |
| **Abrir archivo (`📁`)** | Abre el selector de archivos locales (`PNG`, `JPG`, `WEBP`). |
| **Expandir / Contraer (`⌄` / `⌃`)** | Despliega u oculta el cajón con la vista previa, selector de modo/modelo y resultado de Gemini. |
| **Ventana completa (`⛶`)** | Cambia a la interfaz completa con historial lateral y vista dividida. |
| **Escudo (`🛡`)** | Activa (verde) o desactiva (gris) el modo oculto para videollamadas y capturas. |
| **Ajustes (`⚙`)** | Abre la ventana de configuración. |
| **Cerrar (`✕`)** | Cierra la aplicación. |

![Barra flotante compacta de Assistant OCR](./images/03-widget-flotante-compacto.png)

---

## 4. Cómo capturar y extraer texto (OCR)

Puedes cargar una imagen de **4 maneras**:

1. **Recorte de pantalla:** pulsa **Capturar** o presiona `Ctrl+Alt+O` desde cualquier aplicación. Arrastra un rectángulo sobre el área deseada (soporta escalado HiDPI de Windows). Pulsa `Esc` para cancelar.
2. **Portapapeles:** copia una imagen o toma un recorte del sistema y presiona `Ctrl+V` (o clic en el ícono de pegar).
3. **Archivo local:** haz clic en el ícono de carpeta (`PNG`, `JPG`, `WEBP`).
4. **Arrastrar y soltar:** en la **ventana completa**, suelta una imagen sobre el panel izquierdo.

![Selección de región en pantalla](./images/04-seleccion-recorte.png)

Una vez capturada la imagen, el widget se expande automáticamente:

1. Elige el **Modo de procesamiento**:
   - **Texto plano:** transcripción literal respetando saltos de línea.
   - **Markdown:** conserva encabezados, listas y bloques de código.
   - **Tablas:** convierte tablas de la imagen a formato tabla Markdown.
   - **Prompt propio:** envía instrucciones personalizadas sobre la imagen.
2. Elige el **Modelo**: `3.8 Flash` (muy rápido para OCR diario) o `3.1 Pro` (máxima precisión para texto denso o razonamiento complejo).
3. Pulsa **Extraer** (o **Ejecutar**). Si activas **Auto-ejecutar** en el pie del widget, Gemini procesará cada nueva captura automáticamente.
4. Cuando aparezca el resultado:
   - Puedes editar el texto directamente en el área de resultados.
   - Usa **Copiar** para llevarlo al portapapeles.
   - Usa **Ocultar entrada** si quieres quedarte en modo lectura viendo solo el resultado.

![Widget flotante expandido con resultado de Gemini](./images/05-widget-expandido-resultado.png)

---

## 5. Prompt personalizado y presets rápidos

Cuando seleccionas **Prompt propio** (o **Prompt personalizado** en la vista completa):

- Aparecen **4 presets rápidos** de un clic:
  - **Resumir**
  - **Traducir al español**
  - **Explicar paso a paso**
  - **Lista de puntos**
- También puedes escribir cualquier instrucción libre en el cuadro de texto y pulsar **`Ctrl+Enter`** para ejecutarla al instante.
- Si usas siempre la misma instrucción, haz clic en **Guardar por defecto** para que quede guardada en tus ajustes.

![Modo prompt personalizado con presets](./images/06-prompt-personalizado.png)

---

## 6. Modo oculto para videollamadas y capturas

**Assistant OCR** está pensado para poder consultarse durante videollamadas sin exponerse al resto de participantes ni quedar registrado en grabaciones:

- **Escudo verde activado (predeterminado):**
  - **Invisible al compartir pantalla completa** en Google Meet, Zoom, Microsoft Teams, Discord, OBS o capturas del sistema (mediante `setContentProtection` en Windows 10 2004+/11 y macOS).
  - **Excluido del selector "Compartir una ventana" y de `Alt+Tab`** en Windows (mediante ventana propietaria oculta y estilo `WS_EX_TOOLWINDOW`).
  - **Oculto de la barra de tareas** (configurable en Ajustes).
- **Atajo rápido `Ctrl+Alt+H`:** oculta o vuelve a mostrar el widget al instante en tu propia pantalla si quieres despejar espacio o recuperarlo tras minimizarlo.
- **Escudo gris desactivado:** vuelve la ventana visible en capturas (útil si quieres tomar capturas de tu propio resultado o grabar un tutorial).

![Prueba de modo oculto en videollamada](./images/07-modo-oculto-videollamada.png)

---

## 7. Ventana completa e historial

Haz clic en el ícono de **Ventana completa** (`⛶`) en el widget para abrir el espacio de trabajo amplio:

- **Barra lateral de historial:** guarda automáticamente las últimas **50 extracciones** en disco local. Puedes buscar por texto o modo, seleccionar cualquier registro anterior para recuperar su imagen y resultado, borrar elementos individuales o limpiar todo el historial.
- **Vista dividida:** imagen capturada a la izquierda (con **Zoom 1:1** y soporte para arrastrar y soltar) y resultado editable de Gemini a la derecha.
- **Barra superior propia:** incluye **Modo flotante** (para volver a la barra compacta), **Pin** (fijar siempre encima en vista completa), **Escudo** (privacidad) y controles de ventana.

![Ventana completa con historial y vista dividida](./images/08-ventana-completa-historial.png)

---

## 8. Ajustes avanzados y solución de problemas

En **Ajustes** puedes personalizar:

- **Gemini API Key:** guardar o eliminar tu clave cifrada.
- **Modelo y Modo por defecto:** qué configuración se carga al iniciar la app.
- **Prompt personalizado por defecto.**
- **Atajo global de captura:** presets rápidos (`Ctrl+Alt+O`, `Ctrl+Alt+X`, `Ctrl+Shift+F9`, `F9`) o combinación personalizada.
- **Ejecutar automáticamente al capturar o pegar una imagen.**
- **Copiar automáticamente el texto extraído al portapapeles.**
- **Ocultar widget y recorte en videollamadas y selector de ventanas (Windows/macOS).**
- **Ocultar ícono de la barra de tareas y Alt+Tab (usa `Ctrl+Alt+H` para mostrar/ocultar).**

![Opciones de atajos y privacidad en Ajustes](./images/09-ajustes-privacidad-atajo.png)

### Solución de problemas frecuentes

| Problema | Solución |
| --- | --- |
| **No encuentro el widget en la barra de tareas ni en `Alt+Tab`** | Es el comportamiento esperado con el modo privacidad activo. Presiona **`Ctrl+Alt+H`** para mostrarlo u ocultarlo al instante. |
| **El atajo `Ctrl+Alt+O` no responde** | Puede estar ocupado por otra aplicación (Ajustes mostrará un aviso amarillo). Cambia el atajo en **Ajustes** (por ejemplo `Ctrl+Alt+X` o `F9`). |
| **Error *"No hay una API Key de Gemini configurada"*** | Abre **Ajustes** y pega tu clave de Google AI Studio. |
| **Error temporal `503` / `429` o de red** | La app reintenta automáticamente hasta **5 veces** con espera progresiva y muestra el progreso en pantalla. |
| **En Windows antiguo aparece un recuadro negro en lugar de ocultarse** | `WDA_EXCLUDEFROMCAPTURE` requiere **Windows 10 versión 2004 o superior / Windows 11**. Actualiza Windows para que desaparezca por completo. |
