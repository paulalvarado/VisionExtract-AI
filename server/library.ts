import type { Express, Request, Response } from "express";
import type { GoogleGenAI } from "@google/genai";
import { bufferToDataUrl, dataUrlToBuffer, isConfigured, libraryError, migrate, query, transaction } from "./db";
import { chunkMarkdown, embedAll, embedText, toVectorLiteral } from "./embeddings";

const CHAT_MODEL = "gemini-3.7-flash";
const RETRIEVE_K = 12;

type Row = Record<string, any>;

function fail(res: Response, err: unknown, what: string) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`${what}:`, err);
  res.status(500).json({ error: `${what}: ${message}` });
}

/** Every library route answers the same way when there is no database behind it. */
function guard(res: Response): boolean {
  if (!isConfigured()) {
    res.status(503).json({
      error:
        "La biblioteca no está conectada. Levanta Postgres con `docker compose up` o define DATABASE_URL.",
      code: "NO_DATABASE",
    });
    return false;
  }
  return true;
}

export function mountLibrary(app: Express, getAi: () => GoogleGenAI) {
  /* ------------------------------------------------------------------ */
  /* Estado                                                              */
  /* ------------------------------------------------------------------ */

  app.get("/api/library/status", async (_req, res) => {
    if (!isConfigured()) {
      res.json({ connected: false, reason: "DATABASE_URL no está definida." });
      return;
    }
    try {
      await migrate();
      res.json({ connected: true });
    } catch (err) {
      res.json({ connected: false, reason: libraryError() ?? String(err) });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Libros                                                              */
  /* ------------------------------------------------------------------ */

  app.get("/api/library/books", async (_req, res) => {
    if (!guard(res)) return;
    try {
      const rows = await query<Row>(`
        SELECT b.id, b.title, b.subject, b.created_at, b.updated_at,
               count(DISTINCT d.id)                                  AS documents,
               count(DISTINCT p.id)                                  AS pages,
               count(DISTINCT p.id) FILTER (WHERE p.markdown <> '')  AS extracted,
               count(DISTINCT c.id)                                  AS chunks
        FROM books b
        LEFT JOIN documents d ON d.book_id = b.id
        LEFT JOIN pages p     ON p.document_id = d.id
        LEFT JOIN chunks c    ON c.book_id = b.id
        GROUP BY b.id
        ORDER BY b.updated_at DESC
      `);
      res.json({
        books: rows.map((r) => ({
          id: r.id,
          title: r.title,
          subject: r.subject,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
          documents: Number(r.documents),
          pages: Number(r.pages),
          extracted: Number(r.extracted),
          chunks: Number(r.chunks),
        })),
      });
    } catch (err) {
      fail(res, err, "No se pudo leer la biblioteca");
    }
  });

  app.post("/api/library/books", async (req: Request, res: Response) => {
    if (!guard(res)) return;
    const title = String(req.body?.title ?? "").trim();
    if (!title) {
      res.status(400).json({ error: "El libro necesita un título." });
      return;
    }
    try {
      const [book] = await query<Row>(
        `INSERT INTO books (title, subject) VALUES ($1, $2) RETURNING id, title, subject, created_at, updated_at`,
        [title, String(req.body?.subject ?? "").trim()]
      );
      res.json({ book: { ...book, documents: 0, pages: 0, extracted: 0, chunks: 0 } });
    } catch (err) {
      fail(res, err, "No se pudo crear el libro");
    }
  });

  app.patch("/api/library/books/:id", async (req, res) => {
    if (!guard(res)) return;
    try {
      const [book] = await query<Row>(
        `UPDATE books
            SET title = COALESCE(NULLIF($2, ''), title),
                subject = COALESCE($3, subject),
                updated_at = now()
          WHERE id = $1
          RETURNING id, title, subject, created_at, updated_at`,
        [req.params.id, String(req.body?.title ?? "").trim(), req.body?.subject ?? null]
      );
      if (!book) {
        res.status(404).json({ error: "Ese libro no existe." });
        return;
      }
      res.json({ book });
    } catch (err) {
      fail(res, err, "No se pudo renombrar el libro");
    }
  });

  app.delete("/api/library/books/:id", async (req, res) => {
    if (!guard(res)) return;
    try {
      await query(`DELETE FROM books WHERE id = $1`, [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      fail(res, err, "No se pudo eliminar el libro");
    }
  });

  /* ------------------------------------------------------------------ */
  /* Documentos                                                          */
  /* ------------------------------------------------------------------ */

  app.get("/api/library/books/:id/documents", async (req, res) => {
    if (!guard(res)) return;
    try {
      const rows = await query<Row>(
        `SELECT d.id, d.title, d.total_pages, d.show_boilerplate, d.created_at, d.updated_at,
                d.indexed_at,
                count(p.id) FILTER (WHERE p.markdown <> '') AS extracted,
                count(c.id) AS chunks
           FROM documents d
           LEFT JOIN pages p ON p.document_id = d.id
           LEFT JOIN chunks c ON c.document_id = d.id
          WHERE d.book_id = $1
          GROUP BY d.id
          ORDER BY d.created_at`,
        [req.params.id]
      );
      res.json({
        documents: rows.map((r) => ({
          id: r.id,
          title: r.title,
          totalPages: r.total_pages,
          showBoilerplate: r.show_boilerplate,
          extracted: Number(r.extracted),
          chunks: Number(r.chunks),
          indexedAt: r.indexed_at,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })),
      });
    } catch (err) {
      fail(res, err, "No se pudieron leer los documentos");
    }
  });

  /** Creates the document shell. Pages are saved one by one afterwards. */
  app.post("/api/library/books/:id/documents", async (req, res) => {
    if (!guard(res)) return;
    const title = String(req.body?.title ?? "").trim() || "Documento sin título";
    try {
      const [doc] = await query<Row>(
        `INSERT INTO documents (book_id, title, total_pages, boilerplate, show_boilerplate)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [
          req.params.id,
          title,
          Number(req.body?.totalPages ?? 0),
          req.body?.boilerplate ? JSON.stringify(req.body.boilerplate) : null,
          Boolean(req.body?.showBoilerplate),
        ]
      );
      await query(`UPDATE books SET updated_at = now() WHERE id = $1`, [req.params.id]);
      res.json({ documentId: doc.id });
    } catch (err) {
      fail(res, err, "No se pudo crear el documento");
    }
  });

  /** One page and its crops. Called once per page so no request carries a whole PDF. */
  app.put("/api/library/documents/:id/pages/:number", async (req, res) => {
    if (!guard(res)) return;
    const pageNumber = Number(req.params.number);
    if (!Number.isFinite(pageNumber)) {
      res.status(400).json({ error: "Número de página inválido." });
      return;
    }

    try {
      const pageId = await transaction(async (run) => {
        const [page] = await run<Row>(
          `INSERT INTO pages (document_id, page_number, width, height, markdown, image, redacted, extracted_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (document_id, page_number) DO UPDATE
             SET width = EXCLUDED.width,
                 height = EXCLUDED.height,
                 markdown = EXCLUDED.markdown,
                 image = COALESCE(EXCLUDED.image, pages.image),
                 redacted = EXCLUDED.redacted,
                 extracted_at = EXCLUDED.extracted_at
           RETURNING id`,
          [
            req.params.id,
            pageNumber,
            Number(req.body?.width ?? 0),
            Number(req.body?.height ?? 0),
            req.body?.markdown ?? null,
            dataUrlToBuffer(req.body?.dataUrl),
            dataUrlToBuffer(req.body?.redactedDataUrl),
            req.body?.extractedAt ?? null,
          ]
        );

        // The register is positional, so it is replaced wholesale rather than merged.
        await run(`DELETE FROM crops WHERE page_id = $1`, [page.id]);
        const crops: any[] = Array.isArray(req.body?.crops) ? req.body.crops : [];
        for (let i = 0; i < crops.length; i++) {
          const crop = crops[i];
          await run(
            `INSERT INTO crops (page_id, ordinal, file_name, kind, label, box, image)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              page.id,
              i,
              String(crop.fileName ?? `${String(i + 1).padStart(2, "0")}_recorte.png`),
              String(crop.type ?? "table"),
              String(crop.label ?? ""),
              JSON.stringify(crop.box ?? {}),
              dataUrlToBuffer(crop.dataUrl),
            ]
          );
        }
        return page.id as string;
      });

      await query(
        `UPDATE documents SET updated_at = now(),
            total_pages = GREATEST(total_pages, $2) WHERE id = $1`,
        [req.params.id, pageNumber]
      );
      res.json({ pageId });
    } catch (err) {
      fail(res, err, "No se pudo guardar la página");
    }
  });

  app.put("/api/library/documents/:id", async (req, res) => {
    if (!guard(res)) return;
    try {
      const [doc] = await query<Row>(
        `UPDATE documents
            SET title = COALESCE(NULLIF($2, ''), title),
                total_pages = GREATEST(total_pages, $3),
                boilerplate = $4,
                show_boilerplate = $5,
                updated_at = now()
          WHERE id = $1
          RETURNING id`,
        [
          req.params.id,
          String(req.body?.title ?? "").trim(),
          Number(req.body?.totalPages ?? 0),
          req.body?.boilerplate ? JSON.stringify(req.body.boilerplate) : null,
          Boolean(req.body?.showBoilerplate),
        ]
      );
      if (!doc) {
        res.status(404).json({ error: "Ese documento ya no existe en la biblioteca." });
        return;
      }
      res.json({ documentId: doc.id });
    } catch (err) {
      fail(res, err, "No se pudo actualizar el documento");
    }
  });

  app.get("/api/library/documents/:id", async (req, res) => {
    if (!guard(res)) return;
    try {
      const [doc] = await query<Row>(
        `SELECT id, book_id, title, total_pages, boilerplate, show_boilerplate, created_at
           FROM documents WHERE id = $1`,
        [req.params.id]
      );
      if (!doc) {
        res.status(404).json({ error: "Ese documento no existe." });
        return;
      }

      const pages = await query<Row>(
        `SELECT id, page_number, width, height, markdown, image, redacted, extracted_at
           FROM pages WHERE document_id = $1 ORDER BY page_number`,
        [req.params.id]
      );
      const crops = await query<Row>(
        `SELECT c.page_id, c.ordinal, c.file_name, c.kind, c.label, c.box, c.image
           FROM crops c JOIN pages p ON p.id = c.page_id
          WHERE p.document_id = $1
          ORDER BY c.ordinal`,
        [req.params.id]
      );

      const byPage = new Map<string, Row[]>();
      for (const crop of crops) {
        const list = byPage.get(crop.page_id) ?? [];
        list.push(crop);
        byPage.set(crop.page_id, list);
      }

      res.json({
        document: {
          id: doc.id,
          bookId: doc.book_id,
          title: doc.title,
          totalPages: doc.total_pages,
          currentPage: 1,
          boilerplate: doc.boilerplate ?? undefined,
          showBoilerplate: doc.show_boilerplate,
          createdAt: doc.created_at,
          pages: pages.map((p) => ({
            pageNumber: p.page_number,
            width: p.width,
            height: p.height,
            dataUrl: bufferToDataUrl(p.image) ?? "",
            redactedDataUrl: bufferToDataUrl(p.redacted),
            markdownResult: p.markdown ?? undefined,
            extractedAt: p.extracted_at ?? undefined,
            crops: (byPage.get(p.id) ?? []).map((c, i) => ({
              id: `db_${p.id}_${i}`,
              pageNumber: p.page_number,
              fileName: c.file_name,
              type: c.kind,
              label: c.label,
              box: c.box,
              dataUrl: bufferToDataUrl(c.image),
            })),
          })),
        },
      });
    } catch (err) {
      fail(res, err, "No se pudo abrir el documento");
    }
  });

  app.delete("/api/library/documents/:id", async (req, res) => {
    if (!guard(res)) return;
    try {
      await query(`DELETE FROM documents WHERE id = $1`, [req.params.id]);
      res.json({ ok: true });
    } catch (err) {
      fail(res, err, "No se pudo eliminar el documento");
    }
  });

  /* ------------------------------------------------------------------ */
  /* Indexado vectorial                                                  */
  /* ------------------------------------------------------------------ */

  app.post("/api/library/documents/:id/index", async (req, res) => {
    if (!guard(res)) return;
    try {
      const [doc] = await query<Row>(`SELECT id, book_id FROM documents WHERE id = $1`, [
        req.params.id,
      ]);
      if (!doc) {
        res.status(404).json({ error: "Ese documento no existe." });
        return;
      }

      const pages = await query<Row>(
        `SELECT id, page_number, markdown FROM pages
          WHERE document_id = $1 AND markdown IS NOT NULL AND markdown <> ''
          ORDER BY page_number`,
        [req.params.id]
      );

      if (pages.length === 0) {
        await query(`UPDATE documents SET indexed_at = now() WHERE id = $1`, [req.params.id]);
        res.json({ indexed: 0, pages: 0, note: "No hay páginas extraídas que indexar." });
        return;
      }

      const pending: { pageId: string; heading: string; content: string; ordinal: number }[] = [];
      for (const page of pages) {
        chunkMarkdown(page.markdown).forEach((chunk, i) =>
          pending.push({ pageId: page.id, heading: chunk.heading, content: chunk.content, ordinal: i })
        );
      }

      const vectors = await embedAll(
        getAi(),
        pending.map((c) => embedText(c)),
        "RETRIEVAL_DOCUMENT"
      );

      await transaction(async (run) => {
        // Re-indexing replaces the document's passages; a stale vector is worse
        // than a missing one because the chat cites it with confidence.
        await run(`DELETE FROM chunks WHERE document_id = $1`, [req.params.id]);
        for (let i = 0; i < pending.length; i++) {
          const chunk = pending[i];
          await run(
            `INSERT INTO chunks (document_id, page_id, book_id, ordinal, heading, content, embedding)
             VALUES ($1, $2, $3, $4, $5, $6, $7::vector)`,
            [
              req.params.id,
              chunk.pageId,
              doc.book_id,
              chunk.ordinal,
              chunk.heading,
              chunk.content,
              toVectorLiteral(vectors[i]),
            ]
          );
        }
      });

      await query(`UPDATE documents SET indexed_at = now() WHERE id = $1`, [req.params.id]);
      res.json({ indexed: pending.length, pages: pages.length });
    } catch (err) {
      fail(res, err, "No se pudo indexar el documento");
    }
  });

  /* ------------------------------------------------------------------ */
  /* Chat con recuperación                                               */
  /* ------------------------------------------------------------------ */

  app.post("/api/library/chat", async (req, res) => {
    if (!guard(res)) return;
    const question = String(req.body?.question ?? "").trim();
    if (!question) {
      res.status(400).json({ error: "Escribe una pregunta." });
      return;
    }
    const bookId: string | null = req.body?.bookId ?? null;

    try {
      const [vector] = await embedAll(getAi(), [question], "RETRIEVAL_QUERY");

      const passages = await query<Row>(
        `SELECT c.content, c.heading,
                1 - (c.embedding <=> $1::vector) AS score,
                p.page_number, d.title AS document_title, d.id AS document_id,
                b.title AS book_title, b.id AS book_id
           FROM chunks c
           JOIN pages p     ON p.id = c.page_id
           JOIN documents d ON d.id = c.document_id
           JOIN books b     ON b.id = c.book_id
          WHERE ($2::uuid IS NULL OR c.book_id = $2::uuid)
          ORDER BY c.embedding <=> $1::vector
          LIMIT ${RETRIEVE_K}`,
        [toVectorLiteral(vector), bookId]
      );

      if (passages.length === 0) {
        res.json({
          answer:
            "No hay nada indexado todavía que pueda responder a eso. Extrae un documento y pulsa Indexar.",
          sources: [],
        });
        return;
      }

      const context = passages
        .map(
          (p, i) =>
            `[${i + 1}] ${p.book_title} · ${p.document_title} · página ${p.page_number}` +
            (p.heading ? ` · ${p.heading}` : "") +
            `\n${p.content}`
        )
        .join("\n\n---\n\n");

      const response = await getAi().models.generateContent({
        model: CHAT_MODEL,
        contents: [
          {
            role: "user",
            parts: [
              {
                text:
                  `Eres el asistente de una biblioteca de documentos extraídos. Responde en español, ` +
                  `apoyándote ÚNICAMENTE en los pasajes numerados de abajo.\n\n` +
                  `Reglas:\n` +
                  `- Cita con [n] cada afirmación, usando el número del pasaje.\n` +
                  `- Si los pasajes no contienen la respuesta, dilo claramente y no la inventes.\n` +
                  `- Conserva las tablas en Markdown cuando la respuesta sea tabular.\n\n` +
                  `PASAJES:\n\n${context}\n\nPREGUNTA: ${question}`,
              },
            ],
          },
        ],
      });

      res.json({
        answer: response.text ?? "",
        sources: passages.map((p, i) => ({
          n: i + 1,
          bookId: p.book_id,
          bookTitle: p.book_title,
          documentId: p.document_id,
          documentTitle: p.document_title,
          pageNumber: p.page_number,
          heading: p.heading,
          score: Number(p.score),
          excerpt: String(p.content).slice(0, 320),
        })),
      });
    } catch (err) {
      fail(res, err, "No se pudo responder");
    }
  });
}
