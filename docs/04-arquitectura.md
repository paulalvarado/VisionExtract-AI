# Arquitectura

## Vista de conjunto

```mermaid
flowchart TB
  subgraph Navegador
    UI[React · App.tsx<br/>sesiones · tareas · rutas]
    PDF[pdf.js<br/>rasterizado]
    CV[canvas<br/>recortes · oclusión · membretes]
    UI --- PDF
    UI --- CV
  end

  subgraph Servidor["Servidor Node · Express (server.ts)"]
    AI["/api/auto-detect<br/>/api/extract-markdown"]
    LIB["/api/library/*<br/>server/library.ts"]
    DB[(server/db.ts<br/>pool pg)]
    EMB[server/embeddings.ts<br/>troceado · vectores]
    LIB --> DB
    LIB --> EMB
  end

  G[(Google Gemini)]
  PG[(PostgreSQL 17<br/>+ pgvector)]

  UI -- JSON + imágenes base64 --> AI
  UI -- JSON --> LIB
  AI --> G
  EMB --> G
  LIB -- chat --> G
  DB --> PG
```

El servidor es fino: lo pesado con píxeles ocurre en el navegador, y el servidor guarda la clave de Gemini, hace de proxy hacia el modelo y persiste en Postgres.

## Estructura de carpetas

```
.
├── index.html               Documento HTML; aplica el tema antes del primer pintado
├── server.ts                Express: salud, detección, extracción, Vite o estáticos
├── server/
│   ├── db.ts                Pool de Postgres, migración automática, transacciones
│   ├── library.ts           Rutas /api/library/* (libros, documentos, páginas, índice, chat)
│   ├── embeddings.ts        Troceado del Markdown y embeddings con Gemini
│   └── schema.sql           Esquema idempotente de la base de datos
├── src/
│   ├── main.tsx             Montaje de React
│   ├── App.tsx              Orquestación: sesiones, tareas, autoguardado, rutas, banco
│   ├── router.ts            Router propio sobre la History API
│   ├── sessions.ts          Tipos y etiquetas de sesiones, tareas y guardado
│   ├── library.ts           Cliente HTTP de la biblioteca
│   ├── regions.ts           Nombre, resultado y color de cada tipo de región
│   ├── theme.ts             Tema claro/oscuro (color-scheme)
│   ├── types.ts             Tipos de dominio (DocumentState, PageData, CropItem…)
│   ├── index.css            Tokens de diseño y estilos globales
│   ├── components/          Componentes de la interfaz (ver abajo)
│   └── utils/               Rasterizado, recortes, membretes, Markdown, detección
├── Dockerfile               Imagen de producción multi-etapa
├── docker-compose.yml       Servicios db + api
├── PRODUCT.md · DESIGN.md   Documentos de producto y diseño
└── docs/                    Esta documentación
```

### Componentes

| Componente | Función |
|---|---|
| `Rail` | Cabecera: identidad, documento activo y su estado de guardado, bandeja de tareas, navegación, tema. |
| `Intake` | Pantalla de Inicio: carga de un PDF o una imagen, o el documento de ejemplo. |
| `Library` | Biblioteca: libros, documentos, consulta. Aloja el banco cuando la ruta es un documento. |
| `Stage` | La página con sus regiones: dibujar, mover, redimensionar, alternar la vista ocluida y el membrete. |
| `CropRegister` | Registro de recortes de la página: tipo, etiqueta, borrar y restaurar. |
| `PageRibbon` | Tira de miniaturas de las páginas. |
| `Notation` | Marcas visuales de los tipos de región. |
| `DocumentView` | Vista de exportación: Copiar, `.md`, `.json` y paquete `.zip`. |
| `MarkdownViewer` | Renderizado del Markdown con tablas GFM, figuras resueltas y Mermaid. Se carga bajo demanda mediante `LazyMarkdownViewer`. |
| `MermaidRenderer` | Diagramas Mermaid con la paleta de la aplicación. Mermaid se descarga bajo demanda. |
| `ConfirmDialog` | Confirmación modal (`<dialog>` nativo) para acciones destructivas. |

### Utilidades

| Módulo | Función |
|---|---|
| `utils/pdfHelper.ts` | PDF → páginas PNG. Usa escala 2× con topes de 12 Mpx y 8000 px por lado, abandona la apertura a los 90 s y cede el hilo entre páginas. |
| `utils/imageCropper.ts` | Recortes en alta resolución y página ocluida con rótulos y bandas borradas. |
| `utils/boilerplate.ts` | Detección de membretes por huella de píxeles de las bandas superior e inferior; descarte de regiones que caen en ellas. |
| `utils/regionScan.ts` | Llamada a `/api/auto-detect` (cancelable con `AbortSignal`). |
| `utils/markdown.ts` | Resuelve las referencias a recortes del Markdown (`01_recorte.png`) contra las imágenes reales y limpia los índices. |
| `utils/sampleDocGenerator.ts` | Documento de ejemplo para probar sin archivo. |
| `utils/yieldToMain.ts` | `scheduler.yield()` con respaldo en `setTimeout`. |

## Estado del frontend

### Sesiones

Cada documento abierto es una **sesión** en memoria (`sessions: Record<id, DocumentState>` en `App`). La URL decide qué sesión está delante, y las sesiones guardan el trabajo. Navegar, ir atrás o abrir otro documento **no descarta nada**.

- Un documento que llega por Inicio o por «Añadir documentos» tiene un id provisional (`doc_…`) hasta que se guarda en la biblioteca. Desde ese momento usa su `libraryId` (UUID), y la URL se actualiza sola.
- Al activar otra sesión, las que están **guardadas y sin tareas** se sueltan de memoria; abrirlas de nuevo las trae intactas de la biblioteca.
- Si un documento se borra de la biblioteca, su sesión se cierra.

### Autoguardado

- Cada cambio marca su página como pendiente.
- Unos 1,2 s después del último cambio, se guardan **solo las páginas tocadas**, sin volver a subir la imagen de la página (el servidor conserva la que tiene).
- Si el guardado falla, lo pendiente vuelve a la cola y la cabecera muestra *no se pudo guardar* con un botón para reintentar.
- El estado (*cambios sin guardar*, *guardando…*, *guardado*) aparece en la cabecera.
- Cerrar la pestaña con cambios pendientes o una tarea en marcha pide confirmación (`beforeunload`).

### Tareas en segundo plano

Cada sesión puede tener **una tarea** a la vez:

| Tipo | Origen | Qué hace |
|---|---|---|
| `scan` | Al llegar un documento | Compara membretes y pide regiones para cada página que aún no tiene. |
| `detect` | Botón «Detectar regiones» | Pide regiones de la página actual. |
| `extract` | «Extraer página» o «Extraer todo» | Recorta, ocluye y envía al modelo. |

- Cada tarea lleva un ticket y un `AbortController`: **cancelar** corta también la petición HTTP en curso, y lo ya terminado se conserva.
- Los reconocimientos (`scan`) van **en cola, de uno en uno**, para no lanzar decenas de llamadas simultáneas al modelo. Mientras esperan aparecen como *En cola* y se pueden cancelar.
- Las regiones automáticas solo rellenan páginas que siguen vacías; nunca pisan lo marcado a mano.
- Las tareas se ven en la bandeja **«N tareas»** de la cabecera (con Ir y Cancelar), en el bloque *Abierto en el banco* de la biblioteca y en la barra del banco.

### Rutas

[src/router.ts](../src/router.ts) implementa un router mínimo sobre `history.pushState` y `popstate`:

| Ruta | Vista |
|---|---|
| `/` | Inicio |
| `/biblioteca` | Biblioteca; se corrige al primer libro |
| `/biblioteca/:libro` | Documentos de un libro |
| `/biblioteca/:libro/consultar` | Consulta sobre ese libro |
| `/documento/:id` | Banco del documento |
| `/documento/:id?pagina=N` | Banco en la página N |
| `/documento/:id/lectura` | Lo extraído, renderizado |
| `/documento/:id/fuente` | Lo extraído, en Markdown |
| `/documento/:id/exportar` | Exportación |

- Cambiar de página **reemplaza** la entrada del historial, así que Atrás sale del documento en vez de recorrer páginas.
- Si la ruta es un documento sin sesión abierta, se carga desde la biblioteca.
- Las rutas profundas funcionan al recargar: en producción, Express devuelve `index.html` para cualquier ruta que no sea de la API; en desarrollo lo hace Vite (`appType: "spa"`).

## Servidor

- `server.ts` registra `/api/health`, monta la biblioteca (`mountLibrary`), las rutas de IA y, según `NODE_ENV`, el middleware de Vite o los estáticos de `dist/` con *fallback* SPA.
- Los cuerpos JSON admiten hasta **60 MB**, porque las páginas viajan como PNG en base64. Por eso los documentos se guardan **página a página**, nunca de una vez.
- El cliente de Gemini se crea por petición con `GEMINI_API_KEY`.
- Detalle de los endpoints en [API](06-api.md).

## Rendimiento y plataforma web

| Medida | Dónde |
|---|---|
| División de código: pdf.js, Mermaid, react-markdown y JSZip se cargan con `import()` dinámico | `pdfHelper.ts`, `MermaidRenderer.tsx`, `LazyMarkdownViewer.tsx`, `DocumentView.tsx` |
| `content-visibility: auto` + `contain-intrinsic-block-size` en las páginas del documento renderizado a partir de la segunda | `.doc-page + .doc-page` en `index.css` |
| `fetchpriority="high"` y dimensiones en la página del banco (candidata a LCP) | `Stage.tsx` |
| `loading="lazy"` y `decoding="async"` en miniaturas y figuras | `PageRibbon.tsx`, `MarkdownViewer.tsx` |
| Ceder el hilo principal entre páginas al rasterizar y al comparar membretes | `yieldToMain.ts` |
| `font-size-adjust: from-font` para que el cambio de fuente no mueva el texto | `body` en `index.css` |
| Worker de pdf.js del mismo origen, para no rasterizar en el hilo principal | `pdfHelper.ts` |

### Tema

`<meta name="color-scheme">` es la fuente de verdad: `light dark` sigue al sistema, y `light` o `dark` fijan una elección. Un script en línea en `index.html` aplica la elección guardada (`localStorage['color-scheme']`) antes del primer pintado. El CSS traslada el `<meta>` a la propiedad `color-scheme` mediante `:root:has(meta…)`, y cada token es `light-dark(claro, oscuro)`.

El botón alterna entre «sistema» y «lo contrario de lo que se ve». Si eliges el tema que coincide con el sistema, se borra la elección guardada. El cambio se sincroniza entre pestañas con el evento `storage`.
