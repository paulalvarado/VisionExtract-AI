# Visión general

## El problema

Los extractores de PDF a Markdown suelen pedirle al modelo que lea una página entera de una vez. El texto corrido sale bien, pero lo valioso (tablas densas, gráficos, esquemas) se pierde, se resume o se inventa.

VisionExtract AI separa los dos trabajos:

1. **El texto que rodea a las figuras** se lee de una copia de la página donde las regiones visuales están **tapadas en blanco y rotuladas** con el nombre de su recorte (`01_recorte.png`).
2. **Cada región** se lee de su propio **recorte en alta resolución**.

El modelo recibe las dos cosas en la misma llamada y devuelve Markdown donde cada rótulo se sustituye por el contenido reconstruido de su recorte. Antes de gastar la llamada, el operador ve exactamente qué regiones se van a enviar y puede corregirlas.

## El flujo completo

```mermaid
flowchart LR
  A[PDF o imagen] --> B[Rasterizado<br/>en el navegador]
  B --> C[Membretes<br/>repetidos]
  C --> D[Detección de regiones<br/>Gemini]
  D --> E[Corrección manual<br/>en el banco]
  E --> F[Recortes + página ocluida]
  F --> G[Extracción a Markdown<br/>Gemini]
  G --> H[Biblioteca<br/>PostgreSQL]
  H --> I[Indexado<br/>embeddings]
  I --> J[Consulta con citas]
  G --> K[Exportación<br/>.md · .json · .zip]
```

1. **Rasterizado.** pdf.js dibuja cada página en un `<canvas>` del navegador, a doble resolución con un tope de píxeles, y la guarda como PNG.
2. **Membretes.** Se comparan las bandas superior e inferior de todas las páginas. Las que se repiten (logotipos, pies, encabezados fijos) se marcan como membrete y se retiran antes de leer. Si la banda contiene un número de página variable, no coincide entre páginas y por tanto se conserva.
3. **Detección de regiones.** Por cada página sin regiones se le pide a Gemini que localice tablas, gráficos e imágenes. Las propuestas que caen sobre el membrete se descartan.
4. **Corrección.** En el banco, cada región se puede mover, redimensionar, renombrar, cambiar de tipo o borrar. Las regiones también se pueden dibujar a mano.
5. **Recorte y oclusión.** Al extraer, cada región se recorta a resolución completa. Además se genera la página ocluida: las regiones quedan en blanco con su rótulo y el membrete se borra.
6. **Extracción.** La página ocluida y los recortes se envían juntos a Gemini, que devuelve el Markdown de la página.
7. **Biblioteca.** Todo se autoguarda en PostgreSQL: páginas, recortes, Markdown y página ocluida.
8. **Indexado y consulta.** El Markdown de un documento se trocea, se vectoriza y se guarda en pgvector. Las preguntas se responden solo con los pasajes recuperados, citando documento y página.

## Vocabulario

| Término | Significado |
|---|---|
| **Banco** | La superficie de trabajo de un documento: la página, sus regiones, el registro de recortes y la tira de páginas. |
| **Libro** | Agrupa varios documentos de la biblioteca. La consulta puede limitarse a un libro. |
| **Documento** | Un PDF o una imagen, dividido en páginas. |
| **Página** | Una imagen rasterizada con sus recortes, su Markdown extraído y su versión ocluida. |
| **Región / recorte** | Una zona rectangular de la página de tipo `table`, `chart` o `image`. Sus coordenadas se guardan en porcentaje de la página. El archivo se llama `NN_recorte.png`, numerado por orden. |
| **Oclusión** | La página con las regiones en blanco y rotuladas, que es lo que lee el modelo para el texto. |
| **Membrete** | Bandas de encabezado o pie que se repiten en todo el documento. Se retiran por defecto, y cada documento puede conservarlas. |
| **Sesión** | Un documento abierto en memoria. Sigue abierta aunque mires otra cosa y se autoguarda. |
| **Tarea** | Un trabajo largo de una sesión (reconocimiento, detección o extracción) que corre en segundo plano y se puede cancelar. |
| **Pasaje** | Un trozo del Markdown indexado (un `chunk`), con su vector. Es la unidad que cita la consulta. |

## Qué corre dónde

| En el navegador | En el servidor |
|---|---|
| Rasterizado del PDF (pdf.js) | Proxy hacia Gemini: la clave nunca llega al cliente |
| Detección de membretes (comparación de píxeles) | Detección de regiones y extracción de Markdown |
| Recortes y página ocluida (canvas) | Persistencia en PostgreSQL |
| Edición de regiones, sesiones y cola de tareas | Troceado, embeddings y búsqueda vectorial |
| Exportación `.md`, `.json` y `.zip` | Chat con recuperación de pasajes |

Sin base de datos el banco sigue funcionando entero en el navegador: solo la biblioteca queda desconectada. Las rutas `/api/library/*` responden `503`, pero el servidor arranca igual.

## Alcance

- Pensado para un operador experto o un equipo interno pequeño, en sesiones largas.
- **No hay autenticación ni multiusuario.** Cualquiera que llegue a la URL puede leer y modificar la biblioteca. Consulta [Despliegue](09-despliegue.md#seguridad).
- La interfaz está en español.
