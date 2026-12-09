# Instalación y desarrollo

Todo el trabajo con el proyecto (arrancarlo, desarrollar, verificar tipos y compilar) se hace **dentro de Docker**. No hace falta Node.js ni PostgreSQL instalados en la máquina.

## Requisitos

- Docker con Docker Compose v2 (`docker compose`).
- Una clave de la API de Gemini, que se obtiene en Google AI Studio.
- Los puertos **3000** (aplicación) y **5433** (PostgreSQL) libres. Postgres usa el 5433 del host para no chocar con un Postgres local en el 5432.

Ambos puertos se publican **solo en `127.0.0.1`**: la aplicación no tiene autenticación y las credenciales de Postgres son públicas, así que no deben ser accesibles desde otros equipos de la red.

## Variables de entorno

Se definen en un archivo `.env` en la raíz del proyecto. El archivo `.env` **no se sube a git** (está en `.gitignore`) **ni entra en la imagen Docker** (está en `.dockerignore`).

| Variable | Obligatoria | Uso |
|---|---|---|
| `GEMINI_API_KEY` | Sí | Clave de Gemini. Sin ella, la detección, la extracción, el indexado y el chat responden con error; el resto de la aplicación funciona. `docker compose` se niega a arrancar si falta. |
| `DATABASE_URL` | No | Cadena de conexión a PostgreSQL. Sin ella, la biblioteca queda desconectada y el banco funciona solo en el navegador. En `docker compose` el servicio `api` recibe la suya propia, apuntando al servicio `db`. |
| `PORT` | No | Puerto HTTP del servidor. Por defecto, `3000`. |
| `NODE_ENV` | No | `production` sirve el frontend compilado desde `dist/`; cualquier otro valor monta Vite como middleware (modo desarrollo). |
| `DISABLE_HMR` | No | `true` desactiva la recarga en caliente y la vigilancia de archivos de Vite. |

Ejemplo mínimo de `.env`:

```dotenv
GEMINI_API_KEY=tu-clave-de-gemini
```

Si vas a ejecutar el servidor fuera de `docker compose` y conectarlo a la base de datos expuesta en el host, añade:

```dotenv
DATABASE_URL=postgres://visionextract:visionextract@localhost:5433/visionextract
```

> Las credenciales `visionextract/visionextract` son las del Postgres **local** de `docker-compose.yml`. En cualquier entorno expuesto, cámbialas (ver [Despliegue](09-despliegue.md)).

## Arranque en modo producción (lo habitual)

```sh
docker compose up -d --build
```

Esto levanta dos contenedores:

| Servicio | Contenedor | Puerto en el host | Imagen |
|---|---|---|---|
| `db` | `vision-extract-ai-db` | `127.0.0.1:5433` → 5432 | `pgvector/pgvector:pg17` |
| `api` | `vision-extract-ai-api` | `127.0.0.1:3000` → 3000 | construida desde el `Dockerfile` |

`api` espera a que `db` pase su *healthcheck* (`pg_isready`). El esquema de la base de datos se aplica solo, con la primera petición a la biblioteca (ver [Base de datos](05-base-de-datos.md#cómo-se-aplica-el-esquema)).

Comprobación:

```sh
docker compose ps
curl http://localhost:3000/api/health          # {"status":"ok",...}
curl http://localhost:3000/api/library/status  # {"connected":true}
```

Tras cambiar código, reconstruye la imagen:

```sh
docker compose up -d --build api
```

## Modo desarrollo (recarga en caliente)

El servidor de desarrollo (`npm run dev` → `tsx server.ts`) monta Vite como middleware de Express: el frontend se recarga al guardar y la API usa el mismo puerto.

Primero levanta solo la base de datos:

```sh
docker compose up -d db
```

Después arranca el servidor de desarrollo en un contenedor Node conectado a la red de Compose. `node_modules` va en un volumen con nombre para no mezclar binarios de Linux con la carpeta del proyecto.

```sh
docker run --rm -it --name vea-dev \
  --network vision-extract-ai_default \
  -p 127.0.0.1:3000:3000 \
  -v "$(pwd):/app" \
  -v vea-dev-nm:/app/node_modules \
  -w /app \
  --env-file .env \
  -e DATABASE_URL=postgres://visionextract:visionextract@db:5432/visionextract \
  node:22-alpine sh -c "npm ci && npm run dev"
```

> El modo desarrollo usa el puerto 3000, igual que el contenedor `api`. Antes de arrancarlo, detén `api` con `docker compose stop api`, o cambia `-p 127.0.0.1:3000:3000` por otro puerto, por ejemplo `-p 127.0.0.1:3001:3000`.
>
> En PowerShell, sustituye `$(pwd)` por `${PWD}` y las barras invertidas finales por acentos graves (`` ` ``).

Al terminar:

```sh
docker volume rm vea-dev-nm   # cuando ya no lo necesites
```

## Comandos útiles

Todos se ejecutan dentro de un contenedor Node con el proyecto montado:

```sh
# Verificación de tipos
docker run --rm -v "$(pwd):/app" -v vea-nm:/app/node_modules -w /app node:22-alpine \
  sh -c "npm ci && npx tsc --noEmit"

# Compilación de producción (genera dist/)
docker run --rm -v "$(pwd):/app" -v vea-nm:/app/node_modules -w /app node:22-alpine \
  sh -c "npm ci && npm run build"
```

| Script de `package.json` | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo: Express + Vite middleware, con `tsx`. |
| `npm run dev:watch` | Igual, y además reinicia el servidor al cambiar `server.ts`. |
| `npm run build` | `vite build` (frontend → `dist/`), empaqueta `server.ts` con esbuild en `dist/server.cjs` y copia `server/schema.sql` a `dist/`. |
| `npm start` | Ejecuta `dist/server.cjs` (producción). |
| `npm run lint` | `tsc --noEmit`. |
| `npm run clean` | Borra `dist/`. |

Operación de los contenedores:

```sh
docker compose logs -f api                 # registros de la aplicación
docker compose exec db psql -U visionextract -d visionextract   # consola SQL
docker compose down                        # detener (conserva los datos)
docker compose down -v                     # detener y BORRAR la biblioteca
```

## Limpieza

Los datos de la biblioteca viven en el volumen `vision-extract-ai-pgdata`. Los volúmenes de `node_modules` de los comandos anteriores (`vea-dev-nm`, `vea-nm`) se pueden borrar sin problema. Para quitar imágenes huérfanas de reconstrucciones anteriores:

```sh
docker image prune -f --filter "label=com.docker.compose.project=vision-extract-ai"
```
