# VisionExtract AI

Convierte un PDF o una imagen de documento en **Markdown estructurado sin perder lo que vive en sus tablas, gráficos y figuras**.

Cada página se rasteriza en el navegador. Gemini propone las regiones visuales (tablas, gráficos, imágenes), que se pueden corregir a mano. Cada región se recorta en alta resolución y, en la página, se tapa con un rótulo (`01_recorte.png`). El modelo recibe la página ocluida y los recortes por separado, y devuelve Markdown donde cada hueco se rellena con su contenido: tablas GFM, diagramas Mermaid o descripciones de figura.

Lo extraído se guarda en una **biblioteca** (PostgreSQL + pgvector) organizada en libros. Desde ahí se puede indexar y **consultar con citas** a la página de origen.

## Funcionalidades

- **Entrada:** PDF, PNG y JPG, además de un documento de ejemplo integrado.
- **Detección de regiones:** automática con Gemini o a mano. Cada región se puede mover, redimensionar, renombrar, cambiar de tipo y borrar.
- **Membretes:** los encabezados y pies que se repiten en todas las páginas se detectan comparando píxeles y se retiran antes de leer.
- **Extracción:** por página o del documento completo.
- **Lectura:** Markdown renderizado (con tablas y diagramas) o fuente.
- **Exportación:** portapapeles, `.md`, `.json` y un `.zip` con páginas, páginas ocluidas y recortes.
- **Biblioteca:** libros con varios documentos, autoguardado y un índice vectorial para la consulta (RAG).
- **Trabajo en segundo plano:** cada documento abierto es una sesión. El reconocimiento y la extracción siguen corriendo aunque cambies de vista, se pueden cancelar y van en cola.
- **Rutas reales:** `/biblioteca/:libro` y `/documento/:id?pagina=N` funcionan con Atrás/Adelante, recargas y enlaces directos.

## Inicio rápido

Requisitos: **Docker** con Docker Compose y una **clave de la API de Gemini**.

1. Crea un archivo `.env` en la raíz con tu clave:

   ```dotenv
   GEMINI_API_KEY=tu-clave-de-gemini
   ```

2. Levanta la base de datos y la aplicación:

   ```sh
   docker compose up -d --build
   ```

3. Abre <http://localhost:3000>.

Para detenerlo, usa `docker compose down`. Si además quieres borrar los datos de la biblioteca, añade `-v`.

Todo el trabajo con el proyecto (desarrollo, comprobación de tipos y compilación) se hace dentro de Docker. Consulta [docs/03-instalacion.md](docs/03-instalacion.md).

## Seguridad: pensado para uso local

VisionExtract AI está pensado para que **cada persona lo ejecute en su propio equipo**, con su propia clave de Gemini.

- **No tiene autenticación.** Quien llegue a la aplicación puede leer y borrar la biblioteca y gastar la cuota de Gemini de la clave configurada.
- Por eso `docker-compose.yml` publica la aplicación y la base de datos **solo en `127.0.0.1`**: no son accesibles desde otros equipos de la red.
- **No lo expongas a Internet ni a una red compartida** sin poner delante un control de acceso. Consulta [docs/09-despliegue.md](docs/09-despliegue.md#seguridad).
- Las credenciales de Postgres de `docker-compose.yml` son públicas: sirven solo para uso local.

## Documentación

| Documento | Contenido |
|---|---|
| [Visión general](docs/01-vision-general.md) | Qué hace, el flujo de trabajo y los conceptos |
| [Tecnologías](docs/02-tecnologias.md) | Stack, versiones y por qué cada pieza |
| [Instalación y desarrollo](docs/03-instalacion.md) | Variables de entorno, Docker, modo desarrollo y comandos |
| [Arquitectura](docs/04-arquitectura.md) | Estructura del código, frontend, servidor, sesiones y rutas |
| [Base de datos](docs/05-base-de-datos.md) | Esquema, relaciones, índices, migración y copias de seguridad |
| [API](docs/06-api.md) | Todos los endpoints HTTP |
| [IA y búsqueda](docs/07-ia-y-busqueda.md) | Modelos de Gemini, prompts, troceado, embeddings y chat |
| [Guía de uso](docs/08-guia-de-uso.md) | Cómo se usa la aplicación, paso a paso |
| [Despliegue](docs/09-despliegue.md) | Imagen Docker, Dokploy y producción |
| [Solución de problemas](docs/10-solucion-de-problemas.md) | Errores frecuentes y cómo resolverlos |

Documentos de producto y diseño:

- [PRODUCT.md](PRODUCT.md): propósito, usuarios y restricciones.
- [DESIGN.md](DESIGN.md): sistema visual.

## Licencia

[MIT](LICENSE).

## Stack

React 19 · TypeScript · Vite 6 · Tailwind CSS 4 · Express 4 · Google Gemini (`@google/genai`) · PostgreSQL 17 + pgvector · pdf.js · Mermaid · Docker.
