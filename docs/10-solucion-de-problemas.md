# Solución de problemas

## Arranque

| Síntoma | Causa y solución |
|---|---|
| `docker compose up` falla con `define GEMINI_API_KEY en .env` | Falta la variable. Crea `.env` en la raíz con `GEMINI_API_KEY=…`. |
| `failed to connect to the docker API` | Docker no está arrancado. Arranca Docker Desktop y espera a que `docker info` responda. |
| El puerto 3000 o el 5433 están ocupados | Detén lo que los usa, o cambia el puerto del host en `docker-compose.yml` (`"127.0.0.1:3001:3000"`). |
| No se puede abrir la aplicación desde otro equipo de la red | Es intencionado: los puertos se publican solo en `127.0.0.1` porque la aplicación no tiene autenticación. Ver [Despliegue · Seguridad](09-despliegue.md#seguridad) antes de cambiarlo. |
| El modo desarrollo no arranca porque el puerto 3000 está en uso | El contenedor `api` ya lo ocupa: `docker compose stop api`, o publica el de desarrollo en otro puerto (`-p 127.0.0.1:3001:3000`). |

## Biblioteca

| Síntoma | Causa y solución |
|---|---|
| «La biblioteca no está conectada» | Sin `DATABASE_URL`, o Postgres no responde. Ejecuta `docker compose ps` (el servicio `db` debe estar *healthy*) y `curl localhost:3000/api/library/status`, que indica el motivo. |
| `type "vector" does not exist` | El Postgres no tiene pgvector. Usa la imagen `pgvector/pgvector:pg17` o instala la extensión. |
| «Este documento no se pudo abrir» al recargar | Era un documento sin guardar (con id provisional `doc_…`) de una sesión anterior, o se borró. Los documentos guardados en la biblioteca siempre se pueden reabrir. |
| *no se pudo guardar* en la cabecera | El autoguardado falló; los cambios siguen en memoria. Pulsa **Reintentar guardado**. Si persiste, revisa `docker compose logs api`. |
| *índice desactualizado* | El documento cambió después de indexarse. Pulsa **Indexar** de nuevo. |
| La consulta responde «No hay nada indexado» | Ningún documento del libro está indexado, o no tiene páginas extraídas. |

## Reconocimiento y extracción

| Síntoma | Causa y solución |
|---|---|
| Todas las páginas fallan («Sin respuesta en las páginas …») | Clave de Gemini inválida, sin cuota o con un modelo no disponible para ella. Revisa `docker compose logs api`. |
| Una tarea se queda *En cola* | Otro documento se está reconociendo; van de uno en uno. Míralo en la bandeja **Tareas**, y cancélalo si no lo necesitas. |
| La detección marca el logotipo o el pie como región | No se detectó como membrete (aparece en menos del 60% de las páginas o varía entre ellas). Borra la región a mano. |
| Una tabla o un gráfico salen incompletos | Ajusta la región para que incluya título y leyenda, cambia su tipo si no es el correcto y vuelve a extraer la página. |
| «El PDF está protegido con contraseña» | Quita la contraseña y vuelve a cargarlo. |
| «El PDF tardó demasiado en abrirse» | Archivo dañado o enorme (el límite de apertura es de 90 s). Divídelo. |
| «La página N es demasiado grande para rasterizarla» | La página supera el límite de canvas del navegador. Prueba con otro navegador o reduce el PDF. |
| `413 Payload Too Large` en producción | Un proxy delante corta cuerpos grandes. Sube su límite (el servidor acepta 60 MB). |

## Interfaz

| Síntoma | Causa y solución |
|---|---|
| El tema no se queda | La elección solo se guarda si contradice al sistema; si coincide, la aplicación sigue al sistema. Con el almacenamiento del sitio bloqueado, se aplica solo en la sesión. |
| Los diagramas tardan en aparecer la primera vez | Mermaid se descarga al mostrar el primer diagrama; las siguientes veces ya está en caché. |

## Diagnóstico

```sh
docker compose ps
docker compose logs -f api
curl http://localhost:3000/api/health
curl http://localhost:3000/api/library/status
docker compose exec db psql -U visionextract -d visionextract -c '\dt'
```
