# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary and currently only user: the maker of the tool, working solo or in a small internal team. An expert operator who already knows the documents being processed, works in long uninterrupted sessions, and repeats the same loop many times per document: load a PDF, inspect a page, mark or correct the regions to be cut out, extract, read the result, export. Familiarity with the tool is assumed; onboarding for strangers is not a requirement. Confirmed with the user 2026-09-19.

## Product Purpose

Turn a PDF or document image into structured Markdown without losing what lives in its tables, charts and figures.

The loop it exists to serve: the document is rasterized page by page; visual regions (tables, charts, images) are detected by Gemini or drawn by hand; each region is cut out at high resolution and the page is re-rendered with those regions blanked and stamped with the crop's filename; the blanked page plus the individual crops are sent together to Gemini, which returns Markdown where each blanked slot is filled with the reconstructed content — GFM tables for tables, Mermaid for charts, descriptions for figures. Success is a Markdown document faithful enough to replace the PDF, plus the crops and the page images as a downloadable package.

## Positioning

The occlusion-and-label mechanism is the thing a neighboring PDF-to-Markdown tool does not do. Instead of asking a model to read a whole page at once, the page is split: the surrounding text is read from a page whose visual regions are literally blanked out and rotulated (`01_recorte.png`), and each region is read from its own high-resolution crop. The model is never asked to do two jobs in one image, and the operator can see and correct exactly which regions were taken before spending a call.

The second differentiator is that the regions are editable, not a black box: every detection can be moved, resized, retyped, renamed or deleted before extraction.

## Operating Context

- Runs in the browser; PDF rasterization, cropping and occlusion happen client-side on canvas. Only the resulting images go to the server, which proxies Gemini.
- Two working surfaces: a crop editor over the page image, and a results database over the extracted Markdown. The operator moves between them repeatedly within one document.
- A single document can be many pages; pages are extracted one at a time or in a batch across the whole document.
- Long sessions of close visual comparison between a document page and a crop; the page image is the object under examination and everything else is instrumentation.
- Interface language is Spanish.

## Capabilities and Constraints

Confirmed capabilities:
- PDF and image (PNG/JPG) ingestion; PDF rasterized per page via pdfjs-dist.
- Built-in sample document generator for testing without a file.
- AI auto-detection of visual regions via `POST /api/auto-detect`.
- Manual region drawing, dragging, resizing, relabeling and retyping on the page.
- Three region types: `table`, `chart`, `image`.
- Sequential crop filenames, `NN_recorte.png`, regenerated on every change.
- High-resolution crop extraction plus generation of the occluded page image with stamped filenames.
- Markdown extraction per page or for the whole document via `POST /api/extract-markdown`.
- Results viewing: rendered (with live Mermaid diagrams and GFM tables), raw source, and a crop-inspection view showing what was actually sent to the model.
- Export: clipboard, `.md` file, `.json` database, and a `.zip` package containing Markdown, JSON, original pages, occluded pages and crops.

Constraints:
- Stack is fixed and existing: React 19, TypeScript, Vite 6, Tailwind CSS v4, Express, `@google/genai`, pdfjs-dist, mermaid, jszip, lucide-react. `motion` is installed and currently unused.
- Model in use is `gemini-3.7-flash`, called server-side; the key never reaches the client.
- Deployment target is Dokploy via the committed Dockerfile. The library runs locally, via `docker compose up` (project `vision-extract-ai`, services `api` and `db`).

Added 2026-09-19, confirmed with the user:
- **The library.** Postgres with pgvector persists the work. A **book** groups several documents; a document is one PDF split into pages; a page holds its Markdown and the crops cut out of it. Page rasters, occluded pages and crop images are stored as bytes, so a saved document reopens on the bench exactly as it was left.
- **Retrieval.** An extracted document is chunked by its own headings and paragraphs (tables kept whole), embedded with `gemini-embedding-001` at 1536 dimensions, and stored in a `vector(1536)` column indexed with HNSW under cosine distance. 1536 rather than the model's native 3072 because pgvector's indexes stop at 2000.
- **Chat.** Questions are answered only from the retrieved passages, scoped to one book or the whole library, with a bracketed citation per claim that resolves to the document and page it came from.
- **Repeated letterheads.** Bands that repeat page after page are detected by comparing the pixels, and removed before the model reads the page. Removal is the default and each document carries its own override.

A document not yet saved to a book still lives only in the tab; the bench itself keeps working with no database, and every library route answers 503 rather than failing the boot.

Explicitly undecided: multi-user access and any authentication. Remote/hosted persistence is out of scope — the user asked for local only.

## Brand Commitments

- The product name is **VisionExtract AI**. Confirmed 2026-09-19 to resolve a three-way conflict in the codebase (`VisionExtract AI` in the navbar, `DocVisual AI Extractor` in `metadata.json` and the upload screen, `My Google AI Studio App` in the HTML title). All surfaces unify to VisionExtract AI.
- Spanish is the interface language.
- No other identity constraint exists: there is no logo, no typeface, no palette and no voice the user has made binding. The current slate/indigo appearance is Google AI Studio scaffolding, not a chosen identity.

## Evidence on Hand

- Working implementation of the full loop in `src/` and `server.ts`; the mechanism described above is real, not aspirational.
- `src/utils/sampleDocGenerator.ts` produces a synthetic sample document ("Reporte Financiero y Diagrama de Flujo 2025") used for demonstration. It is generated, not a real report, and must stay labeled as an example.
- No customers, no benchmarks, no testimonials, no pricing, no accuracy figures exist. None may be invented on any surface.

## Product Principles

1. **The document is the subject.** The page under examination is the only thing that should command attention; every control is instrumentation around it.
2. **Show what the model was given.** The occluded page and the crops are inspectable because trust in the output depends on seeing the input. Never hide the mechanism behind a progress bar.
3. **Every automatic decision is correctable.** Detection is a proposal. Moving, resizing, retyping and deleting a region must be faster than redoing the detection.
4. **Built for repetition, not for first impressions.** The operator runs this loop dozens of times per document; speed of the tenth pass matters more than clarity of the first.
5. **Extraction costs a model call.** The interface makes the state before a call unambiguous, so no call is spent on a page that was not ready.

## Accessibility & Inclusion

No product-specific requirement was established. General web accessibility applies: keyboard operability of the page navigation and region editing, visible focus, and text contrast that survives long sessions.
