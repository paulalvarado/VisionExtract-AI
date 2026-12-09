# Guía de uso

## 1. Cargar un documento

Hay dos entradas:

- **Inicio** (`/`): arrastra o elige un PDF, PNG o JPG, o pulsa **Probar con un documento de ejemplo**. El documento estrena un **libro propio** con su nombre.
- **Biblioteca → Añadir documentos**: elige uno o varios archivos, que entran en el **libro abierto**. Si no hay ningún libro, se crea uno con el nombre del primer archivo.

En los dos casos:

1. El PDF se rasteriza en el navegador. Verás «preparando página X de Y».
2. El documento se guarda enseguida en la biblioteca y se abre en el **banco**. Si añadiste varios, se abre el primero.
3. Empieza el **reconocimiento** en segundo plano: primero compara los membretes y después pide a Gemini las regiones de cada página. Las regiones aparecen página a página mientras trabaja.

## 2. El banco

```
┌ cabecera: documento · guardado · [N tareas] · Inicio · Biblioteca · tema ┐
├ ‹ Documentos · [Banco | Documento | Fuente]        Guardado · Añadir  ┤
├ ← 06/19 →  Página    sin regiones marcadas   [Extraer todo] [Extraer página 6] ┤
│ Pliego │                 página                                        │
│ 01     │        (regiones marcadas encima)                             │
│ 02     │   [Detectar regiones] [zoom] [ocluida] [membrete]             │
│ …      ├ Registro de recortes ─────────────────────── [+ Añadir región] ┤
```

| Acción | Cómo |
|---|---|
| Cambiar de página | Flechas de la barra, la tira *Pliego* o las teclas **←** y **→** |
| Dibujar una región | Arrastra sobre la página |
| Añadir una región sin dibujar | **+ Añadir región** |
| Mover o redimensionar | Arrastra la región o sus esquinas. Con la región enfocada, las flechas la mueven un 1% (con **Shift**, un 5%). |
| Cambiar tipo o etiqueta | En el *Registro de recortes* (Enter guarda y Esc cancela) |
| Borrar una región | Papelera del registro o **Supr**/**Retroceso** con la región seleccionada. Las últimas borradas se pueden restaurar. |
| Pedir regiones de esta página | **Detectar regiones** |
| Ver lo que leerá el modelo | El conmutador de página **ocluida** |
| Conservar el membrete | El conmutador de **membrete** (por defecto se retira) |
| Deseleccionar | **Esc** |

Todo cambio se **guarda solo**. El estado aparece en la cabecera: *cambios sin guardar*, *guardando…* o *guardado*.

## 3. Extraer

- **Extraer página N**: recorta, ocluye y envía solo esa página.
- **Extraer todo**: recorre todas las páginas, una tras otra.

Mientras corre una tarea, el botón muestra su progreso y aparece **Cancelar**. Cancelar conserva las páginas que ya terminaron.

## 4. Leer y exportar

En la barra del documento:

- **Documento** (`/documento/:id/lectura`): el Markdown renderizado, con tablas, diagramas y figuras resueltas.
- **Fuente** (`/documento/:id/fuente`): el Markdown tal cual.
- **Exportar** (`/documento/:id/exportar`):
  - **Copiar** al portapapeles.
  - **.md**: el documento consolidado.
  - **.json**: el registro con páginas y recortes.
  - **Paquete .zip**: `documento.md`, `registro.json` y las carpetas `recortes/`, `paginas_ocluidas/` y `paginas_originales/`.

## 5. Trabajar en varios documentos a la vez

- **‹ Documentos** vuelve a la lista sin cerrar nada. El documento queda en *Abierto en el banco*, con su tarea y su estado de guardado.
- En la lista, un documento abierto muestra **Continuar** en lugar de **Abrir** y lo retoma tal como lo dejaste.
- La bandeja **N tareas** de la cabecera lista todo lo que corre en segundo plano, con **Ir** y **Cancelar**.
- Los reconocimientos van **en cola**: si añades varios documentos, se reconocen de uno en uno, y los que esperan aparecen como *En cola*.
- Cada vista tiene su propia URL, así que Atrás, Adelante, recargar y compartir el enlace funcionan.

## 6. Indexar y consultar

1. En la lista del libro, pulsa **Indexar** en cada documento extraído. Si el documento cambió después de indexarse, aparece *índice desactualizado*.
2. Abre **Consultar** (`/biblioteca/:libro/consultar`) y escribe la pregunta.
3. La respuesta cita cada afirmación con `[n]`. Cada fuente lleva al documento y la página de donde salió.

La consulta solo responde con lo indexado de ese libro. Si los pasajes no contienen la respuesta, lo dice.

## 7. Borrar

**Eliminar el libro** y la papelera de cada documento piden confirmación, porque el borrado es definitivo e incluye páginas, recortes, extracciones e índice.

## Tema

El botón de sol o luna alterna entre el tema del sistema y el contrario. Si vuelves al tema que coincide con el del sistema, la aplicación vuelve a seguirlo.
