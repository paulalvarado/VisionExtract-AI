# API

Todas las rutas aceptan y devuelven JSON. El cuerpo admite hasta 60 MB. Los errores responden `{ "error": "mensaje" }` con el código HTTP correspondiente.

Las imágenes viajan como *data URL* (`data:image/png;base64,…`).

> **No hay autenticación.** Ver [Despliegue · Seguridad](09-despliegue.md#seguridad).

## General

### `GET /api/health`

Comprobación de vida (la usa el `HEALTHCHECK` de la imagen).

```json
{ "status": "ok", "time": "2026-12-09T15:23:44.853Z" }
```

## IA

### `POST /api/auto-detect`

Propone las regiones visuales de una página.

**Petición**

```json
{ "imageBase64": "data:image/png;base64,…" }
```

**Respuesta**

```json
{
  "suggestions": [
    {
      "id": "auto_1733750000000_0",
      "type": "table",
      "label": "Tabla de ingresos trimestrales",
      "box": { "x": 12.5, "y": 30.1, "width": 75, "height": 22.4 }
    }
  ]
}
```

- `type` es `table`, `chart` o `image`.
- `box` está en porcentaje (0–100) de la página, con un mínimo de 2% de ancho y de alto.

### `POST /api/extract-markdown`

Extrae el Markdown de una página a partir de la página ocluida y sus recortes.

**Petición**

```json
{
  "pageNumber": 6,
  "mainImageBase64": "data:image/png;base64,…",
  "crops": [
    {
      "fileName": "01_recorte.png",
      "type": "table",
      "label": "Tabla de ingresos",
      "dataUrl": "data:image/png;base64,…"
    }
  ],
  "customPrompt": "Instrucción opcional que sustituye a la de por defecto"
}
```

**Respuesta**

```json
{ "markdown": "# Título…", "pageNumber": 6, "cropsProcessed": 1 }
```

## Biblioteca

Todas responden `503` con `{ "error": "…", "code": "NO_DATABASE" }` si no hay `DATABASE_URL`.

### Estado

| Método y ruta | Descripción |
|---|---|
| `GET /api/library/status` | `{ "connected": true }`, o `{ "connected": false, "reason": "…" }`. Aplica el esquema si aún no estaba aplicado. |

### Libros

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/library/books` | — | `{ books: [{ id, title, subject, documents, pages, extracted, chunks, createdAt, updatedAt }] }`, del más reciente al más antiguo |
| `POST /api/library/books` | `{ title, subject? }` | `{ book }`. `title` es obligatorio. |
| `PATCH /api/library/books/:id` | `{ title?, subject? }` | `{ book }`, o `404` |
| `DELETE /api/library/books/:id` | — | `{ ok: true }`. Borra en cascada todo su contenido. |

### Documentos

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /api/library/books/:id/documents` | — | `{ documents: [{ id, title, totalPages, extracted, chunks, showBoilerplate, indexedAt, createdAt, updatedAt }] }` |
| `POST /api/library/books/:id/documents` | `{ title, totalPages, boilerplate?, showBoilerplate? }` | `{ documentId }`. Crea el documento vacío; las páginas se guardan después. |
| `PUT /api/library/documents/:id` | `{ title?, totalPages, boilerplate, showBoilerplate }` | `{ documentId }`, o `404` |
| `GET /api/library/documents/:id` | — | `{ document }` completo, con todas sus páginas, imágenes y recortes |
| `DELETE /api/library/documents/:id` | — | `{ ok: true }` |

El `document` de `GET /api/library/documents/:id`:

```json
{
  "id": "uuid", "bookId": "uuid", "title": "…", "totalPages": 19, "currentPage": 1,
  "boilerplate": { "header": { "top": 0, "height": 9 }, "comparedPages": 19, "repeatedOn": 19 },
  "showBoilerplate": false, "createdAt": "…",
  "pages": [{
    "pageNumber": 1, "width": 1654, "height": 2339,
    "dataUrl": "data:image/png;base64,…",
    "redactedDataUrl": "data:image/png;base64,…",
    "markdownResult": "…", "extractedAt": "…",
    "crops": [{ "id": "db_…", "pageNumber": 1, "fileName": "01_recorte.png",
                "type": "table", "label": "…", "box": { "x": 0, "y": 0, "width": 0, "height": 0 },
                "dataUrl": "data:image/png;base64,…" }]
  }]
}
```

### Páginas

#### `PUT /api/library/documents/:id/pages/:number`

Crea o actualiza una página y **reemplaza** su lista de recortes.

```json
{
  "width": 1654, "height": 2339,
  "markdown": "… o null",
  "dataUrl": "data:image/png;base64,… o null",
  "redactedDataUrl": "… o null",
  "extractedAt": "… o null",
  "crops": [{ "fileName": "01_recorte.png", "type": "table", "label": "…",
              "box": { "x": 10, "y": 20, "width": 50, "height": 15 }, "dataUrl": "… o null" }]
}
```

Con `dataUrl: null`, **se conserva la imagen** que ya tenía la página. El autoguardado lo usa para enviar solo los cambios. Respuesta: `{ pageId }`.

### Índice y consulta

#### `POST /api/library/documents/:id/index`

Trocea y vectoriza las páginas extraídas del documento, y reemplaza sus pasajes anteriores.

```json
{ "indexed": 84, "pages": 19 }
```

Sin páginas extraídas devuelve `{ "indexed": 0, "pages": 0, "note": "No hay páginas extraídas que indexar." }`.

#### `POST /api/library/chat`

Responde a una pregunta con los pasajes más cercanos.

```json
{ "question": "¿Cómo se ingresa al sitio de emisores?", "bookId": "uuid o null" }
```

Con `bookId: null`, busca en toda la biblioteca.

```json
{
  "answer": "Se ingresa desde … [1][3]",
  "sources": [{
    "n": 1, "bookId": "…", "bookTitle": "…", "documentId": "…", "documentTitle": "…",
    "pageNumber": 6, "heading": "Ingreso al Sitio", "score": 0.82, "excerpt": "…"
  }]
}
```

Los `[n]` de la respuesta corresponden a `sources[n-1]`. Detalle del procedimiento en [IA y búsqueda](07-ia-y-busqueda.md#consulta-rag).
