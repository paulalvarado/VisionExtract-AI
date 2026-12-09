import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookPlus,
  ChevronLeft,
  Code2,
  Database,
  FileDown,
  FilePlus2,
  FileText,
  Layers,
  MessageSquare,
  Package,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { DocumentState } from '../types';
import {
  Answer,
  Book,
  BookDocument,
  LibraryOffline,
  Source,
  ask,
  createBook,
  deleteBook,
  deleteDocument,
  indexDocument,
  indexIsStale,
  libraryStatus,
  listBooks,
  listDocuments,
  saveDocument,
} from '../library';
import { DocumentPane, LibraryTab } from '../router';
import { SessionSummary, saveLabel, taskLabel } from '../sessions';
import { LazyMarkdownViewer as MarkdownViewer } from './LazyMarkdownViewer';
import { plateMeta } from './DocumentView';
import { ConfirmDialog, ConfirmRequest } from './ConfirmDialog';
import { convertPdfToImages } from '../utils/pdfHelper';
import { assetsOfPage, cleanIndexes } from '../utils/markdown';

interface LibraryProps {
  /** What is on the bench right now, so it can be filed into a book. */
  currentDocument: DocumentState | null;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
  /**
   * El banco, cuando la ruta es un documento: se trabaja sin salir de la
   * biblioteca. Mientras se abre, `benchLoading` lo sustituye.
   */
  bench?: React.ReactNode;
  benchLoading?: boolean;
  /** Vuelve de ese banco a la lista de documentos. La sesión sigue abierta. */
  onBackToList: () => void;
  /** Cambia cuando la biblioteca cambia de fondo: las listas se recargan solas. */
  refreshKey?: number;
  /** El libro, la pestaña y la vista del documento: los manda la ruta. */
  bookId?: string;
  tab: LibraryTab;
  pane: DocumentPane;
  onSelectBook: (id: string | undefined, replace?: boolean) => void;
  onSelectTab: (tab: LibraryTab) => void;
  onSelectPane: (pane: DocumentPane) => void;
  /** La vista de documento, donde están Copiar, .md, .json y el paquete completo. */
  onOpenDocumentView?: () => void;
  /** Abre un documento guardado; si ya estaba abierto, retoma su sesión. */
  onOpenDocument: (libraryId: string, page?: number) => void;
  /** Los documentos abiertos en el banco, con su tarea y su autoguardado. */
  sessions: SessionSummary[];
  onOpenSession: (id: string) => void;
  onCancelTask: (id: string) => void;
  onRetrySave: () => void;
  /** El documento del banco acaba de guardarse a mano en un libro. */
  onFiled: (documentId: string, bookId: string) => void;
  /** Un archivo recién rasterizado entra en el libro y empieza a reconocerse. */
  onImportDocument: (doc: DocumentState, bookId: string, show: boolean) => void;
  onDocumentRemoved: (libraryId: string) => void;
  onBookRemoved: (bookId: string) => void;
}

type Turn = { question: string; answer?: Answer; error?: string };

export const Library: React.FC<LibraryProps> = ({
  currentDocument,
  onNotify,
  bench,
  benchLoading,
  onBackToList,
  refreshKey,
  bookId: routeBookId,
  tab,
  pane,
  onSelectBook,
  onSelectTab,
  onSelectPane,
  onOpenDocumentView,
  onOpenDocument,
  sessions,
  onOpenSession,
  onCancelTask,
  onRetrySave,
  onFiled,
  onImportDocument,
  onDocumentRemoved,
  onBookRemoved,
}) => {
  const [connected, setConnected] = useState<boolean | null>(null);
  const [offlineReason, setOfflineReason] = useState('');

  const [books, setBooks] = useState<Book[]>([]);
  const [documents, setDocuments] = useState<BookDocument[]>([]);
  /** Con un documento delante, el libro es el suyo; si no, el de la ruta. */
  const inDocument = Boolean(bench) || Boolean(benchLoading);
  const bookId = (inDocument ? currentDocument?.bookId : routeBookId) ?? null;
  const bookIdRef = useRef(bookId);
  bookIdRef.current = bookId;
  const inDocumentRef = useRef(inDocument);
  inDocumentRef.current = inDocument;
  // Las rutas llegan como funciones nuevas en cada render: se leen de una ref
  // para que las recargas no se disparen solas.
  const selectBookRef = useRef(onSelectBook);
  selectBookRef.current = onSelectBook;

  const [busy, setBusy] = useState<string | null>(null);
  /** Lo que se va a borrar, a la espera de que el usuario lo confirme. */
  const [confirming, setConfirming] = useState<ConfirmRequest | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const addRef = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<{ file: string; done: number; total: number } | null>(null);

  /**
   * Qué ocupa el área de contenido con un documento abierto: el banco (donde se
   * trabaja), su lectura renderizada o su Markdown. Lo dice la ruta.
   */
  const extraction = bench && pane !== 'bench' && currentDocument ? currentDocument : null;
  const extracted = currentDocument
    ? currentDocument.pages.filter((p) => Boolean(p.markdownResult)).length
    : 0;
  const markdown = extraction
    ? extraction.pages
        .map((p) =>
          p.markdownResult
            ? `<!-- ===== PÁGINA ${p.pageNumber} ===== -->\n\n${cleanIndexes(p.markdownResult)}`
            : `<!-- ===== PÁGINA ${p.pageNumber} ===== -->\n\n*(Página ${p.pageNumber} todavía sin extraer)*`
        )
        .join('\n\n---\n\n')
    : '';

  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [asking, setAsking] = useState(false);
  const thread = useRef<HTMLDivElement>(null);

  const book = books.find((b) => b.id === bookId) ?? null;

  /**
   * En la lista de libros, una ruta sin libro o con uno que ya no existe se
   * corrige al primero, sin dejar una entrada rota en el historial.
   */
  const refreshBooks = useCallback(async () => {
    const list = await listBooks();
    setBooks(list);
    if (inDocumentRef.current) return;
    const current = bookIdRef.current;
    if (!current || !list.some((b) => b.id === current)) selectBookRef.current(list[0]?.id, true);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const status = await libraryStatus();
        setConnected(status.connected);
        setOfflineReason(status.reason ?? '');
        if (status.connected) await refreshBooks();
      } catch (err: any) {
        setConnected(false);
        setOfflineReason(err?.message ?? 'No se pudo contactar con el servidor.');
      }
    })();
  }, [refreshBooks]);

  useEffect(() => {
    if (!refreshKey || !connected) return;
    void refreshBooks();
  }, [refreshKey, connected, refreshBooks]);

  /** Al volver a la lista desde un documento, la ruta del libro se revalida. */
  useEffect(() => {
    if (connected && !inDocument) void refreshBooks();
  }, [connected, inDocument, routeBookId, refreshBooks]);

  useEffect(() => {
    if (!bookId) {
      setDocuments([]);
      return;
    }
    let alive = true;
    listDocuments(bookId)
      .then((d) => alive && setDocuments(d))
      .catch((err) => onNotify('error', err.message));
    return () => {
      alive = false;
    };
  }, [bookId, refreshKey, onNotify]);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: 'smooth' });
  }, [turns, asking]);

  const guard = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (err: any) {
      onNotify('error', err instanceof LibraryOffline ? err.message : (err?.message ?? String(err)));
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = () =>
    guard('create', async () => {
      const title = newTitle.trim();
      if (!title) return;
      const created = await createBook(title, '');
      setNewTitle('');
      setCreating(false);
      await refreshBooks();
      onSelectBook(created.id);
      onNotify('success', `Libro «${created.title}» creado.`);
    });

  /**
   * Un libro nunca es un requisito previo: si no hay ninguno abierto, el
   * título que se le pasa crea uno y el documento entra en él.
   */
  const bookFor = async (title: string): Promise<Book> => {
    if (book) return book;
    const created = await createBook(title.trim() || 'Libro sin título', '');
    // Con un documento delante no se cambia de pantalla: el libro se estrena de fondo.
    if (!inDocument) onSelectBook(created.id);
    onNotify('success', `Libro «${created.title}» creado automáticamente.`);
    return created;
  };

  const handleSaveCurrent = () =>
    guard('save', async () => {
      if (!currentDocument) return;
      const target = await bookFor(currentDocument.title);
      const documentId = await saveDocument(target.id, currentDocument);
      onFiled(documentId, target.id);
      await Promise.all([refreshBooks(), listDocuments(target.id).then(setDocuments)]);
      onNotify('success', `«${currentDocument.title}» guardado en «${target.title}».`);
    });

  /** Rasterise one chosen file into a document ready to be filed. */
  const documentFromFile = async (
    file: File,
    onPage: (done: number, total: number, phase?: 'read' | 'raster') => void
  ): Promise<DocumentState> => {
    const base = {
      // Varios archivos pueden rasterizarse en el mismo milisegundo.
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      currentPage: 1,
      createdAt: new Date().toISOString(),
    };

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const pages = await convertPdfToImages(file, onPage);
      return { ...base, totalPages: pages.length, pages };
    }

    if (file.type.startsWith('image/')) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}.`));
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`${file.name} no es una imagen legible.`));
        image.src = dataUrl;
      });
      return {
        ...base,
        totalPages: 1,
        pages: [
          { pageNumber: 1, dataUrl, width: img.naturalWidth, height: img.naturalHeight, crops: [] },
        ],
      };
    }

    throw new Error(`${file.name}: formato no admitido. Usa PDF, PNG o JPG.`);
  };

  /**
   * Los archivos entran en el libro abierto por el mismo camino que un
   * documento de Inicio: aquí solo se rasterizan; después cada uno es una
   * sesión que se guarda en el libro al momento y se reconoce en segundo plano
   * (en cola, cancelable). El primero se abre en el banco para ver cómo avanza.
   */
  const handleAddFiles = (files: FileList | null) =>
    guard('add', async () => {
      if (!files?.length) return;
      const list = Array.from(files);

      // El primer archivo le pone el nombre al libro cuando no hay ninguno.
      const target = await bookFor(list[0].name.replace(/\.[^/.]+$/, ''));
      let started = 0;

      try {
        for (const file of list) {
          setAdding({ file: file.name, done: 0, total: 0 });
          const doc = await documentFromFile(file, (done, total, phase) =>
            setAdding({ file: file.name, done, total: phase === 'read' ? 0 : total })
          );
          onImportDocument(doc, target.id, started === 0);
          started++;
        }
      } finally {
        setAdding(null);
      }

      if (started > 1) {
        onNotify(
          'info',
          `${started} documentos añadidos a «${target.title}». Se reconocen de uno en uno: sigue su avance en «Tareas».`
        );
      }
    });

  const handleIndex = (doc: BookDocument) =>
    guard(`index-${doc.id}`, async () => {
      const result = await indexDocument(doc.id);
      await refreshBooks();
      onNotify(
        result.indexed > 0 ? 'success' : 'info',
        result.note ??
          `${doc.title}: ${result.indexed} pasajes indexados de ${result.pages} páginas extraídas.`
      );
    });

  const handleOpen = (id: string, page?: number) => onOpenDocument(id, page);

  /** La sesión abierta de un documento guardado, si la hay. */
  const sessionOf = (libraryId: string) => sessions.find((s) => s.libraryId === libraryId);

  const handleAsk = async () => {
    const text = question.trim();
    if (!text || asking) return;
    setQuestion('');
    setTurns((t) => [...t, { question: text }]);
    setAsking(true);
    try {
      const result = await ask(text, bookId);
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, answer: result } : turn)));
    } catch (err: any) {
      setTurns((t) => t.map((turn, i) => (i === t.length - 1 ? { ...turn, error: err.message } : turn)));
    } finally {
      setAsking(false);
    }
  };

  /* ---------------- Offline ---------------- */

  if (connected === false) {
    return (
      <div className="stage flex min-h-0 flex-1 items-center justify-center px-5 py-10">
        <div className="max-w-[34rem] text-center">
          <Database className="mx-auto mb-3 h-7 w-7" style={{ color: 'var(--ink-3)' }} />
          <h2 className="text-lg font-semibold tracking-tight text-ink">La biblioteca no está conectada</h2>
          <p className="mx-auto mt-2 max-w-[30rem] text-[0.8125rem] leading-relaxed text-ink-2">
            Los libros viven en Postgres con pgvector. Levántalo y vuelve a esta pestaña.
          </p>
          <pre
            className="t-meta mt-4 overflow-x-auto px-4 py-3 text-left"
            style={{ background: 'var(--chassis)', border: '1px solid var(--line)', borderRadius: 5 }}
          >
            docker compose up -d
          </pre>
          {offlineReason && <p className="t-meta mt-3 text-ink-4">{offlineReason}</p>}
          <button className="btn mt-4" onClick={() => window.location.reload()}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (connected === null) {
    return (
      <div className="stage flex min-h-0 flex-1 items-center justify-center">
        <RefreshCw className="anim-spin h-5 w-5" style={{ color: 'var(--ink-3)' }} />
      </div>
    );
  }

  /* ---------------- Connected ---------------- */

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <ConfirmDialog request={confirming} onClose={() => setConfirming(null)} />

      {/* Books */}
      <nav
        aria-label="Libros"
        className="flex flex-row gap-1.5 overflow-x-auto border-b border-line bg-chassis p-2 md:w-60 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0"
      >
        <div className="t-label hidden px-1 pb-1 md:block">Libros</div>

        {books.map((b) => {
          const current = b.id === bookId;
          return (
            <button
              key={b.id}
              onClick={() => onSelectBook(b.id)}
              aria-current={current ? 'true' : undefined}
              className="flex-shrink-0 rounded-[4px] border px-2.5 py-2 text-left transition-colors md:w-full"
              style={{
                borderColor: current ? 'var(--lamp)' : 'var(--line)',
                background: current ? 'var(--lamp-wash)' : 'var(--chassis-2)',
              }}
            >
              <div
                className="truncate text-[0.8125rem] font-semibold"
                style={{ color: current ? 'var(--lamp)' : 'var(--ink)' }}
              >
                {b.title}
              </div>
              <div className="t-meta mt-0.5 text-ink-4">
                {b.documents} doc · {b.extracted}/{b.pages} pág · {b.chunks} pasajes
              </div>
            </button>
          );
        })}

        {creating ? (
          <div className="flex flex-shrink-0 items-center gap-1 md:w-full">
            <input
              className="field"
              autoFocus
              value={newTitle}
              placeholder="Título del libro · ESC para salir"
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  // Enter también confirma un carácter del IME: mientras se compone, no se crea.
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  handleCreate();
                }
                if (e.key === 'Escape') {
                  setNewTitle('');
                  setCreating(false);
                }
              }}
            />
            <button className="btn btn-sq" onClick={handleCreate} disabled={busy === 'create'} aria-label="Crear libro">
              <BookPlus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button className="btn flex-shrink-0 md:w-full" onClick={() => setCreating(true)}>
            <BookPlus className="h-3.5 w-3.5" />
            <span>Nuevo libro</span>
          </button>
        )}
      </nav>

      {/* Book content */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex flex-col gap-1.5 border-b border-line bg-chassis px-3 py-2 md:px-4">
          {/* Los controles arriba y el texto del libro abajo: con un título largo la
              barra no parte las acciones en una columna rara, y en tablet o móvil
              los botones se envuelven solos antes que empujar el título. */}
          <div className="flex flex-wrap items-center gap-2">
            {inDocument ? (
              <button
                className="btn btn-ghost flex-shrink-0"
                onClick={onBackToList}
                title="Volver a la lista de documentos"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Documentos</span>
              </button>
            ) : (
              <div className="seg flex-shrink-0" role="tablist" aria-label="Vista de la biblioteca">
                <button role="tab" aria-selected={tab === 'documents'} onClick={() => onSelectTab('documents')}>
                  <Database className="h-3.5 w-3.5" />
                  <span>Documentos</span>
                </button>
                <button role="tab" aria-selected={tab === 'chat'} onClick={() => onSelectTab('chat')}>
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Consultar</span>
                </button>
              </div>
            )}

            {bench && (
              <div className="seg flex-shrink-0" role="tablist" aria-label="Vista del documento abierto">
                <button
                  role="tab"
                  aria-selected={pane === 'bench'}
                  onClick={() => onSelectPane('bench')}
                  title="Trabajar el documento en el banco: regiones, oclusión y extracción"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Banco</span>
                </button>
                <button
                  role="tab"
                  aria-selected={pane === 'rendered'}
                  onClick={() => onSelectPane('rendered')}
                  title="El documento extraído, tal como se lee"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Documento</span>
                </button>
                <button
                  role="tab"
                  aria-selected={pane === 'source'}
                  onClick={() => onSelectPane('source')}
                  title="El Markdown guardado, tal cual"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Fuente</span>
                </button>
              </div>
            )}

            {(inDocument || tab === 'documents') && (
              <div className="ml-auto flex flex-shrink-0 items-center gap-2">
                {currentDocument?.libraryId ? (
                  /* Guardado en la biblioteca: los cambios se guardan solos. */
                  inDocument &&
                  (() => {
                    const own = sessions.find((s) => s.active);
                    const label = saveLabel(own?.save) ?? 'guardado';
                    return own?.save === 'error' ? (
                      <button
                        className="btn"
                        onClick={onRetrySave}
                        title="El último autoguardado falló. Los cambios siguen en el banco: pulsa para reintentar."
                      >
                        <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--bad)' }} />
                        <span>Reintentar guardado</span>
                      </button>
                    ) : (
                      <span
                        className="t-meta inline-flex items-center gap-1.5 px-1 text-ink-3"
                        title={`«${currentDocument.title}» se guarda solo en la biblioteca cada vez que cambia.`}
                      >
                        {own?.save === 'saving' && <RefreshCw className="anim-spin h-3 w-3" />}
                        <span style={{ color: own?.save === 'pending' ? 'var(--warn)' : undefined }}>
                          {label}
                        </span>
                      </span>
                    );
                  })()
                ) : currentDocument && (
                  <button
                    className="btn"
                    onClick={handleSaveCurrent}
                    disabled={busy === 'save'}
                    title={`Guardar «${currentDocument.title}» en ${book?.title}`}
                  >
                    {busy === 'save' ? (
                      <RefreshCw className="anim-spin h-3.5 w-3.5" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5" />
                    )}
                    <span>{busy === 'save' ? 'Guardando…' : 'Guardar el del banco'}</span>
                  </button>
                )}

                <button
                  className="btn btn-lamp"
                  onClick={() => addRef.current?.click()}
                  disabled={busy === 'add'}
                  title="Añadir uno o varios PDF o imágenes a este libro"
                >
                  {busy === 'add' ? (
                    <RefreshCw className="anim-spin h-3.5 w-3.5" />
                  ) : (
                    <FilePlus2 className="h-3.5 w-3.5" />
                  )}
                  <span>{busy === 'add' ? 'Añadiendo…' : 'Añadir documentos'}</span>
                </button>

                <input
                  ref={addRef}
                  type="file"
                  multiple
                  accept=".pdf,application/pdf,image/png,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    handleAddFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            )}
          </div>

          {book && (
            <div className="t-meta flex min-w-0 items-center gap-1.5 text-ink-3">
              <span className="truncate" title={book.title}>
                {book.title}
              </span>
              <span className="hidden flex-shrink-0 text-ink-4 sm:inline">
                · {book.chunks} pasajes indexados
              </span>
            </div>
          )}
        </div>

        {adding && (
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-chassis px-3 py-2 md:px-4">
            <RefreshCw className="anim-spin h-3.5 w-3.5 flex-shrink-0" style={{ color: 'var(--lamp)' }} />
            <span className="t-meta truncate text-ink-2">{adding.file}</span>
            <span className="t-meta text-ink-4 tabular-nums">
              {adding.total > 0 ? `preparando página ${adding.done} de ${adding.total}` : 'leyendo…'}
            </span>
            {adding.total > 0 && (
              <progress
                className="meter"
                style={{ inlineSize: '8rem' }}
                max={adding.total}
                value={adding.done}
                aria-label={`Añadiendo ${adding.file}`}
              />
            )}
          </div>
        )}

        {extraction ? (
          <div className="min-h-0 flex-1 overflow-y-auto bg-stage">
            <div className="px-4 py-6 md:px-8 md:py-9">
              <div className="mx-auto max-w-[52rem]">
                {pane === 'rendered' ? (
                  <>
                    <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h1 className="text-[0.9375rem] font-semibold tracking-tight text-ink">
                        {extraction.title}
                      </h1>
                      <span className="t-meta text-ink-3">
                        {extracted} de {extraction.totalPages} páginas extraídas
                      </span>
                      {onOpenDocumentView && (
                        <button
                          className="btn ml-auto"
                          onClick={onOpenDocumentView}
                          title="Abrir la vista de documento: Copiar, .md, .json y el paquete completo"
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>Exportar</span>
                        </button>
                      )}
                    </header>

                    {extraction.pages.map((page) => (
                      <section key={page.pageNumber} className="doc-page">
                        <header className="doc-page-plate">
                          <span className="doc-page-tag">
                            <span>página</span>
                            <span className="doc-page-tag-num">
                              {String(page.pageNumber).padStart(2, '0')}
                            </span>
                          </span>
                          <span className="doc-page-rule" aria-hidden="true" />
                          <span className="doc-page-meta t-meta text-ink-4">{plateMeta(page)}</span>
                        </header>

                        {page.markdownResult ? (
                          <MarkdownViewer
                            content={cleanIndexes(page.markdownResult, 'render')}
                            assets={assetsOfPage(page)}
                          />
                        ) : (
                          <p className="text-[0.8125rem] text-ink-2">
                            Esta página todavía no se ha extraído. Ábrela en el banco y pulsa
                            «Extraer página».
                          </p>
                        )}
                      </section>
                    ))}
                  </>
                ) : (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <span className="t-label truncate">{extraction.title}.md</span>
                      <span className="t-meta flex-shrink-0 text-ink-4 tabular-nums">
                        {markdown.length} caracteres
                      </span>
                    </div>
                    <pre
                      className="t-meta overflow-x-auto p-5 leading-relaxed whitespace-pre-wrap"
                      style={{
                        background: 'var(--chassis-2)',
                        border: '1px solid var(--line)',
                        borderRadius: 5,
                      }}
                    >
                      {markdown}
                    </pre>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : bench ? (
          <div className="flex min-h-0 flex-1 flex-col">{bench}</div>
        ) : benchLoading ? (
          <div className="stage flex min-h-0 flex-1 items-center justify-center">
            <RefreshCw className="anim-spin h-5 w-5" style={{ color: 'var(--ink-3)' }} />
          </div>
        ) : !book ? (
          <div className="stage flex min-h-0 flex-1 items-center justify-center px-5 text-center">
            <div className="max-w-[26rem]">
              <p className="text-ink">La biblioteca está vacía.</p>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-2">
                Pulsa{' '}
                <span className="text-ink">Añadir documentos</span> para meter uno o varios PDF o
                imágenes: el libro se crea solo, con el nombre del primer archivo. También puedes
                crear un libro a mano y guardar dentro lo que extraigas en el banco.
              </p>
            </div>
          </div>
        ) : tab === 'documents' ? (
          <div className="min-h-0 flex-1 overflow-y-auto bg-stage">
            {sessions.length > 0 && (
              /* Lo que sigue abierto en el banco: volver a la lista no lo cierra. */
              <div className="border-b border-line bg-chassis px-3 py-2 md:px-4">
                <div className="t-label pb-1.5">Abierto en el banco</div>
                <ul className="space-y-1">
                  {sessions.map((s) => {
                    const saved = saveLabel(s.save);
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[0.8125rem] text-ink" title={s.title}>
                          {s.title}
                        </span>
                        {s.task && (
                          <span className="t-meta inline-flex items-center gap-1.5 text-ink-3 tabular-nums">
                            <RefreshCw className="anim-spin h-3 w-3" style={{ color: 'var(--lamp)' }} />
                            {taskLabel(s.task)}
                          </span>
                        )}
                        {saved && (
                          <span
                            className="t-meta"
                            style={{
                              color:
                                s.save === 'error'
                                  ? 'var(--bad)'
                                  : s.save === 'saved'
                                    ? 'var(--ink-4)'
                                    : 'var(--warn)',
                            }}
                          >
                            {saved}
                          </span>
                        )}
                        {s.task && (
                          <button
                            className="btn btn-ghost"
                            onClick={() => onCancelTask(s.id)}
                            title="Detener la tarea. Lo que ya terminó se conserva."
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancelar</span>
                          </button>
                        )}
                        <button className="btn" onClick={() => onOpenSession(s.id)} title="Volver al banco, tal como lo dejaste">
                          <Layers className="h-3.5 w-3.5" />
                          <span>Continuar</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {documents.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="mx-auto max-w-[34rem] text-[0.8125rem] leading-relaxed text-ink-2">
                  Este libro está vacío. Pulsa{' '}
                  <span className="text-ink">Añadir documentos</span> para meter uno o varios PDF de
                  golpe
                  {currentDocument ? ', o guarda el que ya tienes en el banco' : ''}. Después ábrelos
                  para extraerlos y pulsa Indexar para poder consultarlos.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--line-faint)]">
                {documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2.5 px-3 py-2.5 md:px-4">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[0.8125rem] font-semibold text-ink">{d.title}</div>
                      <div className="t-meta mt-0.5 flex flex-wrap items-center gap-x-1.5 text-ink-4">
                        <span>
                          {d.extracted}/{d.totalPages} páginas extraídas
                          {d.showBoilerplate ? ' · membrete conservado' : ' · membrete retirado'}
                        </span>
                        {d.chunks > 0 && <span>· {d.chunks} pasajes</span>}
                        {indexIsStale(d) && (
                          <span
                            className="inline-flex items-center gap-1"
                            style={{ color: 'var(--warn)' }}
                            title="El documento cambió después de indexarse: vuelve a pulsar Indexar."
                          >
                            <AlertTriangle className="h-3 w-3" />
                            índice desactualizado
                          </span>
                        )}
                      </div>
                    </div>

                    {sessionOf(d.id)?.task && (
                      <span className="t-meta inline-flex items-center gap-1.5 text-ink-3 tabular-nums">
                        <RefreshCw className="anim-spin h-3 w-3" style={{ color: 'var(--lamp)' }} />
                        {taskLabel(sessionOf(d.id)!.task!)}
                      </span>
                    )}

                    <button
                      className="btn"
                      onClick={() => handleOpen(d.id)}
                      title={
                        sessionOf(d.id)
                          ? 'Volver al banco, tal como lo dejaste'
                          : 'Cargar este documento en el banco'
                      }
                    >
                      <span>{sessionOf(d.id) ? 'Continuar' : 'Abrir'}</span>
                    </button>

                    <button
                      className="btn"
                      onClick={() => handleIndex(d)}
                      disabled={busy === `index-${d.id}` || d.extracted === 0}
                      title={
                        d.extracted === 0
                          ? 'No hay páginas extraídas que indexar'
                          : 'Trocear y vectorizar las páginas extraídas para poder consultarlas'
                      }
                    >
                      {busy === `index-${d.id}` ? (
                        <RefreshCw className="anim-spin h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>Indexar</span>
                    </button>

                    <button
                      className="btn btn-sq btn-ghost"
                      aria-label={`Eliminar ${d.title}`}
                      title="Eliminar de la biblioteca"
                      onClick={() =>
                        setConfirming({
                          title: `¿Eliminar «${d.title}»?`,
                          body: `Se borran sus ${d.totalPages} páginas, los recortes, lo extraído y su índice. No se puede deshacer.`,
                          confirm: 'Eliminar documento',
                          onConfirm: () =>
                            guard(`del-${d.id}`, async () => {
                              await deleteDocument(d.id);
                              onDocumentRemoved(d.id);
                              await Promise.all([refreshBooks(), listDocuments(bookId!).then(setDocuments)]);
                            }),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-ink-4 transition-colors hover:text-[var(--bad)]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-center gap-2 border-t border-line px-3 py-2 md:px-4">
              <button
                className="btn btn-ghost"
                onClick={() => {
                  const target = bookId!;
                  setConfirming({
                    title: `¿Eliminar el libro «${book.title}»?`,
                    body: `Se borran sus ${book.documents} ${book.documents === 1 ? 'documento' : 'documentos'} con todas sus páginas, recortes, extracciones e índices. No se puede deshacer.`,
                    confirm: 'Eliminar el libro',
                    onConfirm: () =>
                      guard('del-book', async () => {
                        await deleteBook(target);
                        onBookRemoved(target);
                        await refreshBooks();
                      }),
                  });
                }}
                title="Eliminar el libro entero y todo su contenido"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Eliminar el libro</span>
              </button>
            </div>
          </div>
        ) : (
          /* ---------------- Chat ---------------- */
          <div className="flex min-h-0 flex-1 flex-col bg-stage">
            <div ref={thread} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8">
              {turns.length === 0 && (
                <div className="mx-auto max-w-[34rem] text-center">
                  <p className="text-[0.8125rem] leading-relaxed text-ink-2">
                    Pregunta sobre <span className="text-ink">{book.title}</span>. La respuesta se
                    construye solo con los pasajes indexados de este libro, y cada afirmación viene
                    con la página de la que salió.
                  </p>
                  {book.chunks === 0 && (
                    <p className="t-meta mt-3" style={{ color: 'var(--warn)' }}>
                      Este libro no tiene nada indexado. Pulsa Indexar en sus documentos.
                    </p>
                  )}
                </div>
              )}

              <div className="mx-auto max-w-[52rem] space-y-6">
                {turns.map((turn, i) => (
                  <div key={i}>
                    <p className="mb-3 flex items-start gap-2 text-[0.9375rem] font-semibold text-ink">
                      <span
                        aria-hidden="true"
                        className="mt-2 inline-block h-1.5 w-1.5 flex-shrink-0"
                        style={{ background: 'var(--lamp)' }}
                      />
                      <span>{turn.question}</span>
                    </p>

                    {turn.error ? (
                      <p className="t-meta pl-3.5" style={{ color: 'var(--bad)' }}>
                        {turn.error}
                      </p>
                    ) : turn.answer ? (
                      <div className="pl-3.5">
                        <MarkdownViewer content={turn.answer.answer} />

                        {turn.answer.sources.length > 0 && (
                          <ul className="mt-4 space-y-1 border-t border-line pt-3">
                            {turn.answer.sources.map((s: Source) => (
                              <li key={s.n}>
                                <button
                                  onClick={() => handleOpen(s.documentId, s.pageNumber)}
                                  className="flex w-full items-baseline gap-2 rounded-[3px] px-1.5 py-1 text-left transition-colors hover:bg-[var(--chassis)]"
                                  title={s.excerpt}
                                >
                                  <span className="t-meta flex-shrink-0" style={{ color: 'var(--lamp)' }}>
                                    [{s.n}]
                                  </span>
                                  <span className="t-meta truncate text-ink-2">
                                    {s.documentTitle} · pág. {s.pageNumber}
                                    {s.heading ? ` · ${s.heading}` : ''}
                                  </span>
                                  <span className="t-meta ml-auto flex-shrink-0 text-ink-4 tabular-nums">
                                    {s.score.toFixed(2)}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : (
                      <p className="t-meta anim-pulse pl-3.5 text-ink-3">Buscando en los pasajes…</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <form
              className="flex items-center gap-2 border-t border-line bg-chassis px-3 py-2.5 md:px-4"
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
            >
              <input
                className="field"
                style={{ height: '2.25rem' }}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={`Pregunta sobre ${book.title}…`}
                aria-label="Tu pregunta"
              />
              <button className="btn btn-lamp btn-lg" type="submit" disabled={asking || !question.trim()}>
                {asking ? <RefreshCw className="anim-spin h-4 w-4" /> : <Send className="h-4 w-4" />}
                <span className="hidden sm:inline">Preguntar</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
