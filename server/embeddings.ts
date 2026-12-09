import { GoogleGenAI } from "@google/genai";

/**
 * Retrieval lives or dies on how the page was cut up, so the splitter follows
 * the document's own structure: headings first, then paragraphs, and never
 * through the middle of a table.
 */

export const EMBED_MODEL = "gemini-embedding-001";
/** pgvector indexes stop at 2000 dimensions, so the vector is asked for at 1536. */
export const EMBED_DIMS = 1536;

const MAX_CHARS = 1400;
const MIN_CHARS = 60;

export interface Chunk {
  heading: string;
  content: string;
}

function isTableRow(line: string): boolean {
  return line.trimStart().startsWith("|");
}

/** Paragraph-sized blocks, with fenced code and tables kept whole. */
function blocksOf(body: string): string[] {
  const lines = body.split("\n");
  const blocks: string[] = [];
  let buffer: string[] = [];
  let fenced = false;

  const flush = () => {
    const text = buffer.join("\n").trim();
    if (text) blocks.push(text);
    buffer = [];
  };

  for (const line of lines) {
    if (line.trimStart().startsWith("```")) {
      fenced = !fenced;
      buffer.push(line);
      if (!fenced) flush();
      continue;
    }
    if (fenced) {
      buffer.push(line);
      continue;
    }
    // A blank line ends a paragraph, but never a table that is still running.
    if (line.trim() === "" && !isTableRow(buffer[buffer.length - 1] ?? "")) {
      flush();
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    buffer.push(line);
  }
  flush();
  return blocks;
}

export function chunkMarkdown(markdown: string): Chunk[] {
  const clean = (markdown ?? "").replace(/<!--[\s\S]*?-->/g, "").trim();
  if (!clean) return [];

  const sections: { heading: string; body: string[] }[] = [{ heading: "", body: [] }];
  let fenced = false;

  for (const line of clean.split("\n")) {
    if (line.trimStart().startsWith("```")) fenced = !fenced;
    const heading = !fenced && /^#{1,4}\s+/.test(line) ? line.replace(/^#{1,4}\s+/, "").trim() : null;
    if (heading) sections.push({ heading, body: [] });
    else sections[sections.length - 1].body.push(line);
  }

  const chunks: Chunk[] = [];

  for (const section of sections) {
    const blocks = blocksOf(section.body.join("\n"));
    let current: string[] = [];
    let size = 0;

    const emit = () => {
      const content = current.join("\n\n").trim();
      if (content.length >= MIN_CHARS || (content && chunks.length === 0)) {
        chunks.push({ heading: section.heading, content });
      } else if (content && chunks.length > 0) {
        // A scrap on its own retrieves nothing; it belongs to what came before.
        chunks[chunks.length - 1].content += `\n\n${content}`;
      }
      current = [];
      size = 0;
    };

    for (const block of blocks) {
      if (size > 0 && size + block.length > MAX_CHARS) emit();
      current.push(block);
      size += block.length + 2;
    }
    emit();
  }

  return chunks.filter((c) => c.content.trim().length > 0);
}

/** What the model is asked to embed: the heading gives the passage its context. */
export function embedText(chunk: Chunk): string {
  return chunk.heading ? `${chunk.heading}\n\n${chunk.content}` : chunk.content;
}

function normalize(vector: number[]): number[] {
  const norm = Math.hypot(...vector);
  return norm > 0 ? vector.map((v) => v / norm) : vector;
}

/** pgvector reads a bracketed list, not a JSON array of strings. */
export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}

export async function embedAll(
  ai: GoogleGenAI,
  texts: string[],
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"
): Promise<number[][]> {
  if (texts.length === 0) return [];

  const out: number[][] = [];
  // Batched, because a long manual is thousands of passages and one request
  // per passage would spend the whole session on round trips.
  const BATCH = 32;

  for (let i = 0; i < texts.length; i += BATCH) {
    const slice = texts.slice(i, i + BATCH);
    const response = await ai.models.embedContent({
      model: EMBED_MODEL,
      contents: slice,
      config: { taskType, outputDimensionality: EMBED_DIMS },
    });

    const vectors = response.embeddings ?? [];
    if (vectors.length !== slice.length) {
      throw new Error(
        `El modelo devolvió ${vectors.length} vectores para ${slice.length} pasajes.`
      );
    }
    for (const item of vectors) {
      const values = item.values ?? [];
      if (values.length !== EMBED_DIMS) {
        throw new Error(`Vector de ${values.length} dimensiones; se esperaban ${EMBED_DIMS}.`);
      }
      out.push(normalize(values));
    }
  }

  return out;
}
