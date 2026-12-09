# IA y búsqueda

Toda llamada a Gemini se hace desde el servidor con `GEMINI_API_KEY`; la clave nunca llega al navegador.

| Uso | Modelo | Dónde |
|---|---|---|
| Detección de regiones | `gemini-3.7-flash` | `server.ts` → `/api/auto-detect` |
| Extracción a Markdown | `gemini-3.7-flash` | `server.ts` → `/api/extract-markdown` |
| Respuestas de la consulta | `gemini-3.7-flash` | `server/library.ts` → `CHAT_MODEL` |
| Embeddings | `gemini-embedding-001` (1536 dim.) | `server/embeddings.ts` → `EMBED_MODEL` |

Para cambiar de modelo, edita esas constantes y reconstruye la imagen.

## Detección de regiones

- **Entrada:** la imagen de la página.
- **Petición al modelo:** que localice tablas (`table`), gráficos y diagramas (`chart`) e ilustraciones, fotos o mapas (`image`), que incluya título y leyenda dentro del recuadro y que ignore los párrafos de texto.
- **Formato de respuesta:** forzado por `responseSchema`. Es una lista de `{ type, label, box_2d }`, donde `box_2d` es `[ymin, xmin, ymax, xmax]` en escala 0–1000.
- **Procesado en el servidor:** convierte la caja a porcentaje `{ x, y, width, height }`, la recorta a los límites de la página y le impone un tamaño mínimo del 2%.
- **Filtrado en el cliente:** descarta las regiones que caen sobre las bandas de membrete (`dropBoilerplateCrops`).

En el reconocimiento automático, una página que ya tiene regiones (porque alguien las marcó a mano) no se vuelve a consultar.

## Extracción multimodal

Una sola llamada por página. Partes que se envían, en orden:

1. Texto que explica que la imagen principal tiene los recortes tapados con su nombre de archivo.
2. **La página ocluida**: regiones en blanco con el rótulo `NN_recorte.png` y membrete borrado.
3. Por cada recorte: su nombre, tipo, etiqueta y la instrucción de insertar su contenido donde aparece el rótulo, seguidos de **la imagen del recorte**.
4. La instrucción de la consulta y las reglas del sistema.

Resumen de las reglas:

- Transcribir todo el texto en Markdown estructurado y sustituir cada rótulo por la extracción de su recorte.
- **Tablas:** como tablas Markdown, con encabezados, unidades y notas.
- **Gráficos:** en Mermaid si es fiel. Si el gráfico es demasiado complejo, una descripción exhaustiva con todos los datos.
- **Figuras:** `![01_recorte.png](01_recorte.png) *descripción*`, con el nombre exacto, para que el visor lo resuelva contra la imagen real.
- **Índices:** como listas anidadas (tres niveles como máximo), sin puntos de relleno y sin repetir entradas.
- **Membretes:** no se transcriben las bandas en blanco.
- Solo se devuelve Markdown.

Al leer, el visor (`utils/markdown.ts`) resuelve cada referencia `NN_recorte.png` contra el recorte real de la página, por nombre o por etiqueta, y limpia los índices mal formados.

## Membretes

No usan IA. `utils/boilerplate.ts` reduce la banda superior y la inferior de cada página (el 10% de su altura) a una huella binaria de 32×8 y las compara entre páginas. Una banda es membrete si al menos el **60% de las páginas** (y como mínimo 2) coinciden con ella con una tolerancia del 12% de los bits. En ese caso:

- **Se borra** de la página ocluida antes de la extracción. Las reglas del prompt le dicen al modelo que ignore esas zonas en blanco.
- **Se descartan** las regiones propuestas que caen dentro de ella.
- Cada documento puede **conservar** el membrete (`showBoilerplate`) desde el banco.

Una banda con un número de página que cambia no coincide entre páginas, de modo que se conserva.

## Indexado

`POST /api/library/documents/:id/index`:

1. **Troceado** (`chunkMarkdown`), que sigue la estructura del documento:
   - Divide por encabezados `#`–`####` (fuera de bloques de código); cada encabezado abre una sección.
   - Dentro de una sección, agrupa párrafos hasta unos **1400 caracteres**.
   - **Nunca parte una tabla ni un bloque de código.**
   - Un trozo de menos de 60 caracteres se une al anterior.
   - Se ignoran los comentarios HTML.
2. **Texto a vectorizar:** `encabezado + "\n\n" + contenido`, para que el pasaje no pierda su contexto.
3. **Embeddings:** `gemini-embedding-001`, `taskType: RETRIEVAL_DOCUMENT`, 1536 dimensiones, en lotes de 32 y normalizados a norma 1.
4. **Escritura:** dentro de una transacción, borra los pasajes anteriores del documento e inserta los nuevos; después actualiza `indexed_at`.

Si un documento cambia después de indexarse, la lista lo marca como *índice desactualizado* y hay que volver a pulsar **Indexar**.

## Consulta (RAG)

`POST /api/library/chat`:

1. Vectoriza la pregunta con `taskType: RETRIEVAL_QUERY`.
2. Recupera los **12 pasajes** más cercanos por distancia coseno (`<=>`, índice HNSW), limitados al libro si se indica.
3. Monta el contexto numerado `[n] libro · documento · página N · encabezado` con el texto de cada pasaje.
4. Pide a `gemini-3.7-flash` que responda en español **solo con esos pasajes**, que cite cada afirmación con `[n]`, que diga claramente si los pasajes no contienen la respuesta y que conserve las tablas.
5. Devuelve la respuesta y las fuentes con su puntuación (`1 − distancia`). En la interfaz, cada fuente abre el documento en su página.

## Costes y límites

- Reconocer un documento cuesta **una llamada por página** sin regiones. Extraer cuesta **una llamada por página**, con la página y sus recortes como imágenes.
- Los reconocimientos van en **cola**, un documento cada vez. Así, añadir varios PDFs de golpe no dispara cientos de llamadas simultáneas.
- Indexar cuesta un lote de embeddings por cada 32 pasajes, y cada pregunta, un embedding más una generación.
- Cancelar una tarea aborta la petición en curso desde el navegador. La llamada que el servidor ya hizo a Gemini se completa igualmente.
