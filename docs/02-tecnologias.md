# Tecnologías

Las versiones son las que resuelve `package-lock.json`.

## Frontend

| Tecnología | Versión | Función |
|---|---|---|
| React | 19.2 | Interfaz. Un componente raíz (`App`) orquesta sesiones, tareas y rutas. |
| TypeScript | 5.8 | Tipado de cliente y servidor. Se usa para verificar tipos (`tsc --noEmit`), no para compilar. |
| Vite | 6.4 | Servidor de desarrollo (como middleware de Express) y empaquetado de producción. |
| Tailwind CSS | 4.3 | Utilidades de estilo. Los tokens de diseño son variables CSS en `src/index.css` (`@theme inline`). |
| pdf.js (`pdfjs-dist`) | 6.2 | Rasterizado de PDF en el navegador con un Web Worker del mismo origen. **Se carga bajo demanda.** |
| Mermaid | 11.17 | Dibuja los diagramas que devuelve el modelo. **Se carga bajo demanda.** |
| react-markdown + remark-gfm | 10.1 / 4.0 | Renderizado del Markdown extraído con tablas GFM. **Se carga bajo demanda.** |
| JSZip | 3.10 | Paquete `.zip` de exportación. **Se carga al exportar.** |
| lucide-react | 0.546 | Iconos. |
| motion | 12.43 | Instalado, sin uso actualmente. |

La navegación usa un **router propio** sobre la History API ([src/router.ts](../src/router.ts)); no hay dependencia de router externa.

## Servidor

| Tecnología | Versión | Función |
|---|---|---|
| Node.js | 22 (imagen `node:22-alpine`) | Entorno de ejecución. |
| Express | 4.22 | API HTTP. En producción también sirve el frontend compilado. |
| `@google/genai` | 2.19 | Cliente de Gemini: detección, extracción, embeddings y chat. |
| `pg` | 8.23 | Cliente de PostgreSQL con un pool de 8 conexiones. |
| dotenv | 17.4 | Carga `.env` en desarrollo. |
| tsx | 4.23 | Ejecuta `server.ts` en desarrollo sin compilar. |
| esbuild | 0.25 | Empaqueta el servidor a `dist/server.cjs` para producción. |

## Datos e IA

| Tecnología | Detalle |
|---|---|
| PostgreSQL 17 | Imagen `pgvector/pgvector:pg17`. |
| pgvector | Columna `vector(1536)` con índice HNSW por distancia coseno. |
| `pgcrypto` | `gen_random_uuid()` para las claves primarias. |
| Gemini `gemini-3.7-flash` | Detección de regiones, extracción multimodal a Markdown y respuestas del chat. |
| Gemini `gemini-embedding-001` | Embeddings de 1536 dimensiones (el modelo admite 3072, pero los índices de pgvector se limitan a 2000). |

Los detalles de los modelos están en [IA y búsqueda](07-ia-y-busqueda.md).

## Infraestructura

| Tecnología | Función |
|---|---|
| Docker | Todo el trabajo con el proyecto se hace en contenedores. |
| Docker Compose | Servicios `db` (Postgres + pgvector) y `api` (la aplicación). |
| Dokploy | Destino de despliegue de la imagen del `Dockerfile`. |

## Plataforma web

El frontend sigue los lineamientos de *Modern Web Guidance*:

- División de código con `import()` dinámico: el bundle inicial pesa unos 325 kB (99 kB comprimido).
- Tema claro/oscuro con `<meta name="color-scheme">` y `light-dark()`.
- `content-visibility: auto` en las páginas largas del documento renderizado.
- `fetchpriority` en la imagen principal y carga diferida en miniaturas y figuras.
- `scheduler.yield()` en los bucles pesados, con respaldo en `setTimeout`.
- `<dialog>` nativo para las confirmaciones.
- `<progress>` nativo para las barras de progreso.
- Atajos de Enter compatibles con IME.

Más detalle en [Arquitectura · Rendimiento](04-arquitectura.md#rendimiento-y-plataforma-web).
