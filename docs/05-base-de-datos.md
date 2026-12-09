# Base de datos

PostgreSQL 17 con las extensiones **pgvector** (vectores e índice HNSW) y **pgcrypto** (`gen_random_uuid()`). El esquema completo está en [server/schema.sql](../server/schema.sql).

## Conexión

| Entorno | Cadena |
|---|---|
| Servicio `api` de Compose | `postgres://visionextract:visionextract@db:5432/visionextract` (la inyecta `docker-compose.yml`) |
| Desde el host | `postgres://visionextract:visionextract@localhost:5433/visionextract` |

El pool (`server/db.ts`) abre como máximo 8 conexiones y cierra las inactivas a los 30 s. Sin `DATABASE_URL`, todas las rutas de la biblioteca responden `503` con `code: "NO_DATABASE"`, y el servidor arranca igual.

## Modelo de datos

```mermaid
erDiagram
  books ||--o{ documents : contiene
  documents ||--o{ pages : "se divide en"
  pages ||--o{ crops : "tiene"
  documents ||--o{ chunks : "se indexa en"
  pages ||--o{ chunks : "origen de"
  books ||--o{ chunks : "ámbito de"

  books {
    uuid id PK
    text title
    text subject
    timestamptz created_at
    timestamptz updated_at
  }
  documents {
    uuid id PK
    uuid book_id FK
    text title
    int total_pages
    jsonb boilerplate
    bool show_boilerplate
    timestamptz indexed_at
    timestamptz created_at
    timestamptz updated_at
  }
  pages {
    uuid id PK
    uuid document_id FK
    int page_number
    int width
    int height
    text markdown
    bytea image
    bytea redacted
    timestamptz extracted_at
  }
  crops {
    uuid id PK
    uuid page_id FK
    int ordinal
    text file_name
    text kind
    text label
    jsonb box
    bytea image
  }
  chunks {
    uuid id PK
    uuid document_id FK
    uuid page_id FK
    uuid book_id FK
    int ordinal
    text heading
    text content
    vector embedding
    timestamptz created_at
  }
```

Todas las claves foráneas usan `ON DELETE CASCADE`: borrar un libro borra sus documentos, páginas, recortes y pasajes.

### `books`

Agrupa documentos. `updated_at` ordena la lista de libros (el más reciente primero) y se actualiza al añadir un documento.

### `documents`

Un PDF o una imagen.

| Columna | Detalle |
|---|---|
| `total_pages` | Nunca disminuye: se actualiza con `GREATEST`. |
| `boilerplate` | Las bandas de membrete detectadas, en JSON: `{ header?: {top, height}, footer?: {top, height}, comparedPages, repeatedOn }`, en porcentaje de la altura de la página. |
| `show_boilerplate` | `true` conserva el membrete al extraer. Por defecto se retira. |
| `indexed_at` | Última vez que se indexó. Si `updated_at` es posterior, la interfaz marca el índice como **desactualizado**. |

### `pages`

Una página, única por `(document_id, page_number)`.

| Columna | Detalle |
|---|---|
| `image` | La página rasterizada (PNG en bytes). Al guardar con `image = NULL` **se conserva la existente** (`COALESCE`), y así funciona el autoguardado ligero. |
| `redacted` | La página ocluida que se envió al modelo. Se invalida al cambiar las regiones. |
| `markdown` | Lo extraído. Una página cuenta como extraída si `markdown <> ''`. |
| `extracted_at` | Momento de la extracción. |

### `crops`

Las regiones de una página, en orden (`ordinal`, único por página). Al guardar una página, sus recortes **se reemplazan enteros**, porque la numeración es posicional.

| Columna | Detalle |
|---|---|
| `file_name` | `NN_recorte.png`; el Markdown lo referencia por este nombre. |
| `kind` | `table`, `chart` o `image`. |
| `box` | `{ x, y, width, height }` en porcentaje (0–100) de la página. |
| `image` | El recorte en alta resolución, una vez generado al extraer. |

### `chunks`

Los pasajes indexados para la consulta.

| Columna | Detalle |
|---|---|
| `heading` | El encabezado bajo el que estaba el pasaje; se antepone al texto para vectorizarlo. |
| `content` | El texto del pasaje (como máximo unos 1400 caracteres; las tablas y los bloques de código no se parten). |
| `embedding` | `vector(1536)` normalizado (`gemini-embedding-001`). |
| `book_id` | Duplicado a propósito, para filtrar la consulta por libro sin joins. |

Reindexar un documento **borra y vuelve a crear** todos sus pasajes en una transacción.

## Índices

| Índice | Tabla | Uso |
|---|---|---|
| `documents_book_idx` | `documents (book_id)` | Documentos de un libro. |
| `pages_document_idx` | `pages (document_id, page_number)` | Páginas de un documento en orden. |
| `crops_page_idx` | `crops (page_id)` | Recortes de una página. |
| `chunks_document_idx` | `chunks (document_id)` | Reindexado y borrado. |
| `chunks_book_idx` | `chunks (book_id)` | Consulta limitada a un libro. |
| `chunks_embedding_idx` | `chunks USING hnsw (embedding vector_cosine_ops)` | Búsqueda por similitud coseno (`<=>`). |

Los vectores se piden a 1536 dimensiones porque los índices de pgvector (`hnsw`, `ivfflat`) no admiten más de 2000.

## Cómo se aplica el esquema

No hay herramienta de migraciones. `schema.sql` está escrito para ser **idempotente** (`CREATE … IF NOT EXISTS`, `ALTER TABLE … ADD COLUMN IF NOT EXISTS`), y `migrate()` en `server/db.ts` lo ejecuta entero **una vez por proceso**, en la primera consulta. Si la base de datos todavía está arrancando, el siguiente intento lo reintenta.

Para cambiar el esquema:

1. Añade la sentencia a `server/schema.sql` en forma idempotente. Para una columna nueva, usa `ALTER TABLE … ADD COLUMN IF NOT EXISTS …`.
2. Reconstruye y reinicia `api`. El cambio se aplica con la primera petición a la biblioteca.

En la imagen de producción, `schema.sql` se copia junto a `dist/server.cjs` durante `npm run build`.

## Almacenamiento

Las imágenes (página, página ocluida y recortes) se guardan como `bytea`. Un PDF de 20 páginas rasterizado a doble escala ocupa del orden de decenas de MB. Para ver cuánto ocupa la biblioteca:

```sql
SELECT pg_size_pretty(pg_database_size('visionextract'));

SELECT relname, pg_size_pretty(pg_total_relation_size(relid))
  FROM pg_catalog.pg_statio_user_tables
 ORDER BY pg_total_relation_size(relid) DESC;
```

## Consultas útiles

```sql
-- Libros con su contenido
SELECT b.title, count(DISTINCT d.id) docs, count(DISTINCT p.id) paginas,
       count(DISTINCT p.id) FILTER (WHERE p.markdown <> '') extraidas
  FROM books b
  LEFT JOIN documents d ON d.book_id = b.id
  LEFT JOIN pages p ON p.document_id = d.id
 GROUP BY b.id ORDER BY b.updated_at DESC;

-- Documentos con el índice desactualizado
SELECT title, updated_at, indexed_at
  FROM documents
 WHERE indexed_at IS NULL OR updated_at > indexed_at + interval '1 second';
```

Consola SQL:

```sh
docker compose exec db psql -U visionextract -d visionextract
```

## Copias de seguridad

```sh
# Copia (formato comprimido de pg_dump)
docker compose exec -T db pg_dump -U visionextract -Fc visionextract > biblioteca.dump

# Restauración sobre una base vacía
docker compose exec -T db pg_restore -U visionextract -d visionextract --clean --if-exists < biblioteca.dump
```

Los datos persisten en el volumen Docker `vision-extract-ai-pgdata`. `docker compose down -v` **lo borra**.
