import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

/**
 * The library's Postgres. Absent DATABASE_URL the app still runs — the bench
 * works entirely in the browser — and every library route answers 503 instead
 * of the server failing to boot.
 */

let pool: Pool | null = null;
let ready: Promise<void> | null = null;
let failure: string | null = null;

export function isConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function libraryError(): string | null {
  return failure;
}

function schemaPath(): string {
  // Read from beside the source in dev, and from beside the bundle in the
  // image, where esbuild has flattened everything into dist/.
  const here =
    typeof __dirname === "string" ? __dirname : dirname(fileURLToPath(import.meta.url));
  for (const candidate of [join(here, "schema.sql"), join(here, "server", "schema.sql")]) {
    try {
      readFileSync(candidate, "utf8");
      return candidate;
    } catch {
      // try the next one
    }
  }
  throw new Error("No se encontró schema.sql junto al servidor.");
}

export function getPool(): Pool {
  if (!pool) {
    if (!isConfigured()) throw new Error("DATABASE_URL no está definida.");
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 8,
      idleTimeoutMillis: 30_000,
    });
    pool.on("error", (err) => console.error("Error inesperado en el pool de Postgres:", err));
  }
  return pool;
}

/** Apply the schema once per process. Every route awaits this. */
export function migrate(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const sql = readFileSync(schemaPath(), "utf8");
      await getPool().query(sql);
      failure = null;
      console.log("Biblioteca lista: esquema aplicado.");
    })().catch((err) => {
      failure = err?.message ?? String(err);
      ready = null; // let the next request retry a database that was still booting
      throw err;
    });
  }
  return ready;
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  values: unknown[] = []
): Promise<T[]> {
  await migrate();
  const result = await getPool().query(text, values);
  return result.rows as T[];
}

/** Run several statements as one unit; used wherever a write spans tables. */
export async function transaction<T>(fn: (run: typeof query) => Promise<T>): Promise<T> {
  await migrate();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const run = (async (text: string, values: unknown[] = []) => {
      const result = await client.query(text, values);
      return result.rows;
    }) as typeof query;
    const out = await fn(run);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** `data:image/png;base64,...` to the bytes Postgres stores. */
export function dataUrlToBuffer(dataUrl?: string | null): Buffer | null {
  if (!dataUrl) return null;
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  try {
    return Buffer.from(dataUrl.slice(comma + 1), "base64");
  } catch {
    return null;
  }
}

export function bufferToDataUrl(buf?: Buffer | null, mime = "image/png"): string | undefined {
  if (!buf || buf.length === 0) return undefined;
  return `data:${mime};base64,${buf.toString("base64")}`;
}
