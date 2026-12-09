-- VisionExtract AI — the library.
--
-- A book groups documents; a document is one PDF split into pages; a page
-- holds its Markdown and the crops that were cut out of it. Chunks carry the
-- embeddings the chat retrieves from.
--
-- Applied on every boot and written to be idempotent.

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS books (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text        NOT NULL,
  subject     text        NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id          uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  title            text        NOT NULL,
  total_pages      integer     NOT NULL DEFAULT 0,
  boilerplate      jsonb,
  show_boilerplate boolean     NOT NULL DEFAULT false,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS documents_book_idx ON documents (book_id);

ALTER TABLE documents ADD COLUMN IF NOT EXISTS indexed_at timestamptz;

CREATE TABLE IF NOT EXISTS pages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id  uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_number  integer NOT NULL,
  width        integer NOT NULL DEFAULT 0,
  height       integer NOT NULL DEFAULT 0,
  markdown     text,
  image        bytea,
  redacted     bytea,
  extracted_at timestamptz,
  UNIQUE (document_id, page_number)
);

CREATE INDEX IF NOT EXISTS pages_document_idx ON pages (document_id, page_number);

CREATE TABLE IF NOT EXISTS crops (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id     uuid NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  ordinal     integer NOT NULL,
  file_name   text    NOT NULL,
  kind        text    NOT NULL,
  label       text    NOT NULL DEFAULT '',
  box         jsonb   NOT NULL,
  image       bytea,
  UNIQUE (page_id, ordinal)
);

CREATE INDEX IF NOT EXISTS crops_page_idx ON crops (page_id);

-- One retrievable passage. `embedding` is 1536-wide so it can carry an index:
-- pgvector's ivfflat and hnsw both stop at 2000 dimensions.
CREATE TABLE IF NOT EXISTS chunks (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  page_id     uuid NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  book_id     uuid NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  ordinal     integer NOT NULL,
  heading     text    NOT NULL DEFAULT '',
  content     text    NOT NULL,
  embedding   vector(1536),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS chunks_document_idx ON chunks (document_id);
CREATE INDEX IF NOT EXISTS chunks_book_idx ON chunks (book_id);

-- Cosine distance, matching the operator the retrieval query uses.
CREATE INDEX IF NOT EXISTS chunks_embedding_idx
  ON chunks USING hnsw (embedding vector_cosine_ops);
