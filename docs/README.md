# Documentación de VisionExtract AI

Índice de la documentación técnica y de uso. Para una presentación breve, consulta el [README del proyecto](../README.md).

1. [Visión general](01-vision-general.md): qué problema resuelve, el flujo completo y el vocabulario (banco, libro, sesión, recorte, oclusión, membrete).
2. [Tecnologías](02-tecnologias.md): cada dependencia, su versión y su función.
3. [Instalación y desarrollo](03-instalacion.md): requisitos, `.env`, arranque con Docker, modo desarrollo con recarga en caliente y comandos útiles.
4. [Arquitectura](04-arquitectura.md): estructura de carpetas, módulos del frontend y del servidor, sesiones, autoguardado, tareas en segundo plano, rutas y rendimiento.
5. [Base de datos](05-base-de-datos.md): esquema de PostgreSQL + pgvector, relaciones, índices, cómo se aplica el esquema, consultas útiles y copias de seguridad.
6. [API](06-api.md): referencia de todos los endpoints HTTP.
7. [IA y búsqueda](07-ia-y-busqueda.md): modelos de Gemini, detección de regiones, extracción multimodal, troceado, embeddings y chat con citas.
8. [Guía de uso](08-guia-de-uso.md): cómo se trabaja con la aplicación.
9. [Despliegue](09-despliegue.md): la imagen Docker de producción y su despliegue en Dokploy.
10. [Solución de problemas](10-solucion-de-problemas.md): errores frecuentes y cómo resolverlos.

Documentos de producto que viven en la raíz:

- [PRODUCT.md](../PRODUCT.md): usuarios, propósito, posicionamiento y restricciones confirmadas.
- [DESIGN.md](../DESIGN.md): sistema visual (paleta, tipografía, componentes).
