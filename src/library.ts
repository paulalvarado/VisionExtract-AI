import { DocumentState, PageData } from './types';

/** The library API, as the bench talks to it. */

export interface Book {
  id: string;
  title: string;
  subject: string;
  documents: number;
  pages: number;
  extracted: number;
  chunks: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookDocument {
  id: string;
  title: string;
  totalPages: number;
  extracted: number;
  chunks: number;
  /** Null until indexed; older than `updatedAt` means the index is stale. */
  indexedAt: string | null;
  showBoilerplate: boolean;
  createdAt: string;
  updatedAt: string;
}

/** True when the document changed after the last time it was indexed. */
export function indexIsStale(d: BookDocument): boolean {
  if (d.extracted === 0) return false;
  if (!d.indexedAt) return true;
  return new Date(d.updatedAt).getTime() > new Date(d.indexedAt).getTime() + 1000;
}

export interface Source {
  n: number;
  bookId: string;
  bookTitle: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  heading: string;
  score: number;
  excerpt: string;
}

export interface Answer {
  answer: string;
  sources: Source[];
}

export class LibraryOffline extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/library${path}`, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  });

  const payload = await response.json().catch(() => ({}) as any);
  if (!response.ok) {
    if (payload?.code === 'NO_DATABASE') throw new LibraryOffline(payload.error);
    throw new Error(payload?.error || `El servidor respondió ${response.status}`);
  }
  return payload as T;
}

const body = (data: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(data) });

export const libraryStatus = () =>
  call<{ connected: boolean; reason?: string }>('/status');

export const listBooks = () => call<{ books: Book[] }>('/books').then((r) => r.books);

export const createBook = (title: string, subject: string) =>
  call<{ book: Book }>('/books', body({ title, subject })).then((r) => r.book);

export const renameBook = (id: string, title: string) =>
  call<{ book: Book }>(`/books/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) });

export const deleteBook = (id: string) => call<{ ok: true }>(`/books/${id}`, { method: 'DELETE' });

export const listDocuments = (bookId: string) =>
  call<{ documents: BookDocument[] }>(`/books/${bookId}/documents`).then((r) => r.documents);

export const deleteDocument = (id: string) =>
  call<{ ok: true }>(`/documents/${id}`, { method: 'DELETE' });

export const indexDocument = (id: string) =>
  call<{ indexed: number; pages: number; note?: string }>(`/documents/${id}/index`, {
    method: 'POST',
  });

export const ask = (question: string, bookId: string | null) =>
  call<Answer>('/chat', body({ question, bookId }));

export const openDocument = (id: string) =>
  call<{ document: DocumentState & { bookId: string } }>(`/documents/${id}`).then((r) => ({
    ...r.document,
    // Carrying the id back is what lets a later save update this same record.
    libraryId: r.document.id,
    bookId: r.document.bookId,
  }));

/** The document's own fields, without its pages. */
function metaOf(doc: DocumentState) {
  return {
    title: doc.title,
    totalPages: doc.totalPages,
    boilerplate: doc.boilerplate ?? null,
    showBoilerplate: Boolean(doc.showBoilerplate),
  };
}

/** Updates the document's own fields (title, membrete) without touching its pages. */
export const updateDocumentMeta = (documentId: string, doc: DocumentState) =>
  call<{ documentId: string }>(`/documents/${documentId}`, {
    method: 'PUT',
    body: JSON.stringify(metaOf(doc)),
  });

/**
 * Saves one page and its register. Without `withImage` the page's raster is
 * not sent: the server keeps the one it already has, so an autosave after
 * moving a region weighs kilobytes, not the whole scanned sheet.
 */
export function savePage(documentId: string, page: PageData, withImage = true) {
  return call(`/documents/${documentId}/pages/${page.pageNumber}`, {
    method: 'PUT',
    body: JSON.stringify({
      width: page.width,
      height: page.height,
      markdown: page.markdownResult ?? null,
      dataUrl: withImage ? page.dataUrl : null,
      redactedDataUrl: page.redactedDataUrl ?? null,
      extractedAt: page.extractedAt ?? null,
      crops: page.crops.map((c) => ({
        fileName: c.fileName,
        type: c.type,
        label: c.label,
        box: c.box,
        dataUrl: c.dataUrl ?? null,
      })),
    }),
  });
}

/**
 * Saves the bench's document into a book. Pages go one at a time: a whole
 * rasterised manual in a single request would be tens of megabytes.
 */
export async function saveDocument(
  bookId: string,
  doc: DocumentState,
  onProgress?: (done: number, total: number) => void
): Promise<string> {
  const meta = metaOf(doc);

  // A document already filed is updated in place. Without this, extracting on
  // the bench and saving again would leave a second copy in the book.
  let documentId: string;
  if (doc.libraryId) {
    try {
      ({ documentId } = await updateDocumentMeta(doc.libraryId, doc));
    } catch {
      // Deleted from the library behind our back: file it fresh.
      ({ documentId } = await call<{ documentId: string }>(
        `/books/${bookId}/documents`,
        body(meta)
      ));
    }
  } else {
    ({ documentId } = await call<{ documentId: string }>(`/books/${bookId}/documents`, body(meta)));
  }

  for (let i = 0; i < doc.pages.length; i++) {
    await savePage(documentId, doc.pages[i]);
    onProgress?.(i + 1, doc.pages.length);
  }

  return documentId;
}
