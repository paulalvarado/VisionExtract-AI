# Despliegue

## La imagen Docker

El [Dockerfile](../Dockerfile) es multi-etapa, sobre `node:22-alpine`:

| Etapa | Qué hace |
|---|---|
| `deps` | `npm ci` con todas las dependencias. |
| `build` | Copia el código y ejecuta `npm run build`: frontend en `dist/`, servidor en `dist/server.cjs` y `schema.sql` en `dist/`. |
| `production` | `npm ci --omit=dev`, copia `dist/`, corre como usuario `node` y arranca con `dumb-init node dist/server.cjs`. |

- Expone el puerto **3000** y fija `NODE_ENV=production`.
- **Healthcheck:** `curl -f http://localhost:3000/api/health` cada 30 s.
- La imagen lleva `bash` y `curl` para depurar desde la terminal de Dokploy.
- El `.dockerignore` deja fuera `node_modules`, `dist`, todos los `.env`, `.git`, los archivos de Docker y los `*.md` (esta documentación no entra en la imagen).

Construirla a mano:

```sh
docker build -t vision-extract-ai .
docker run --rm -p 3000:3000 \
  -e GEMINI_API_KEY=… \
  -e DATABASE_URL=postgres://usuario:clave@host:5432/base \
  vision-extract-ai
```

## Dokploy

1. Crea una aplicación de tipo **Dockerfile** apuntando al repositorio.
2. Puerto del contenedor: **3000**.
3. Variables de entorno de la aplicación:
   - `GEMINI_API_KEY` (obligatoria).
   - `DATABASE_URL`, apuntando a un Postgres **con pgvector**. Por ejemplo, un servicio de base de datos de Dokploy con la imagen `pgvector/pgvector:pg17`.
4. La extensión `vector` la crea el propio esquema (`CREATE EXTENSION IF NOT EXISTS vector`). El usuario de la base de datos necesita permiso para crear extensiones, o la extensión debe estar ya creada.
5. El esquema se aplica solo con la primera petición a la biblioteca; no hay paso de migración aparte.

Sin `DATABASE_URL`, la aplicación funciona igualmente como banco de extracción sin biblioteca.

## Seguridad

El proyecto está pensado para **uso local individual**: cada persona lo ejecuta en su equipo con su propia clave de Gemini. Para ese uso, `docker-compose.yml` publica la aplicación y Postgres **solo en `127.0.0.1`**, de modo que otros equipos de la misma red (oficina, Wi‑Fi pública) no pueden entrar.

Si lo despliegas en un servidor:

- **No hay autenticación ni control de acceso.** Cualquiera que llegue a la URL puede leer, modificar y borrar la biblioteca, y gastar cuota de Gemini con tu clave. En un servidor expuesto, ponla detrás de un control de acceso: autenticación básica en el proxy de Dokploy o Traefik, una VPN, Cloudflare Access o similar.
- Cambia las credenciales `visionextract/visionextract` del `docker-compose.yml` en cualquier entorno que no sea local (son públicas en el repositorio), y no expongas el puerto de Postgres.
- Mantén las dependencias al día: `npm audit` dentro de Docker muestra lo pendiente, y `npm audit fix` aplica los arreglos que no rompen compatibilidad.
- La clave de Gemini solo vive en el servidor. No la pongas nunca en el código ni en variables que lleguen al frontend.
- El cuerpo de las peticiones admite hasta 60 MB. Si hay un proxy delante, ajusta su límite (por ejemplo, `client_max_body_size` en nginx).

## Copias de seguridad

Ver [Base de datos · Copias de seguridad](05-base-de-datos.md#copias-de-seguridad). En Dokploy, programa copias del servicio de Postgres desde su panel.
