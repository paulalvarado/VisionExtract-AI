import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, RefreshCw, X } from 'lucide-react';
import { CropItem, BoilerplateBands, DocumentState, PageData } from './types';
import { Rail } from './components/Rail';
import { Library } from './components/Library';
import { Intake } from './components/Intake';
import { Stage } from './components/Stage';
import { CropRegister } from './components/CropRegister';
import { PageRibbon } from './components/PageRibbon';
import { DocumentView } from './components/DocumentView';
import { processPageCrops } from './utils/imageCropper';
import { blankBandsOf, detectBoilerplateBands, dropBoilerplateCrops } from './utils/boilerplate';
import { requestPageRegions } from './utils/regionScan';
import { createBook, libraryStatus, openDocument, saveDocument, savePage, updateDocumentMeta } from './library';
import { DocumentPane, LibraryTab, Route, paths, useRouter } from './router';
import { BackgroundTask, SaveState, SessionSummary, TaskKind, taskLabel } from './sessions';
import { ThemeContext, useTheme } from './theme';


type Status = { type: 'success' | 'error' | 'info'; text: string };

/** Una pasada en curso: su ticket y el interruptor que corta sus peticiones. */
type Run = { ticket: number; controller: AbortController };

/** Filenames are positional: renumber on every change so the register matches the crops. */
function renumber(crops: CropItem[]): CropItem[] {
  return crops.map((crop, i) => ({ ...crop, fileName: `${String(i + 1).padStart(2, '0')}_recorte.png` }));
}

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}

/** La dirección de un documento: la de la biblioteca en cuanto la tiene. */
const keyOf = (d: { id: string; libraryId?: string }) => d.libraryId ?? d.id;

function isAbort(err: unknown): boolean {
  return (err as any)?.name === 'AbortError';
}

/** Cuánto esperar tras el último cambio antes de autoguardar. */
const AUTOSAVE_DELAY = 1200;

export default function App() {
  const [theme, toggleTheme] = useTheme();

  /**
   * Los documentos abiertos, por id. Salir del banco para mirar otro documento
   * no descarta nada: la sesión sigue aquí, con su tarea corriendo y su
   * autoguardado, hasta que está guardada y quieta.
   */
  const [sessions, setSessions] = useState<Record<string, DocumentState>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;
  const activeRef = useRef(activeId);
  activeRef.current = activeId;

  const doc = activeId ? (sessions[activeId] ?? null) : null;

  /**
   * La ruta manda qué se ve; las sesiones guardan el trabajo. Navegar, ir
   * atrás o recargar nunca toca un documento abierto.
   */
  const { route, navigate } = useRouter();
  const routeRef = useRef<Route>(route);
  routeRef.current = route;

  /** Sube cuando cambia algo de la biblioteca de fondo, para que recargue sus listas. */
  const [booksVersion, setBooksVersion] = useState(0);

  const [status, setStatus] = useState<Status | null>(null);
  const notify = useCallback((type: Status['type'], text: string) => setStatus({ type, text }), []);
  const [hoveredCropId, setHoveredCropId] = useState<string | null>(null);
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);
  /** Recortes borrados, por sesión y página, para poder restaurarlos. */
  const [retired, setRetired] = useState<Record<string, Record<number, CropItem[]>>>({});

  useEffect(() => {
    if (!status || status.type === 'error') return;
    const timer = window.setTimeout(() => setStatus(null), 5000);
    return () => window.clearTimeout(timer);
  }, [status]);

  /** Los avisos de una tarea: los de progreso solo si su documento está delante. */
  const say = useCallback((id: string, type: Status['type'], text: string, progress = false) => {
    if (id === activeRef.current) {
      setStatus({ type, text });
      return;
    }
    if (progress) return;
    const title = sessionsRef.current[id]?.title;
    setStatus({ type, text: title ? `«${title}»: ${text}` : text });
  }, []);

  /* ---- Sesiones ---- */

  const updateSession = useCallback((id: string, fn: (d: DocumentState) => DocumentState) => {
    setSessions((prev) => (prev[id] ? { ...prev, [id]: fn(prev[id]) } : prev));
  }, []);

  /* ---- Tareas en segundo plano ---- */

  const [tasks, setTasks] = useState<Record<string, BackgroundTask>>({});
  const runs = useRef<Record<string, Run>>({});
  const ticketSeq = useRef(0);

  /** Una sesión corre una sola tarea a la vez: empezar otra corta la anterior. */
  const startRun = useCallback((id: string): Run => {
    runs.current[id]?.controller.abort();
    const run = { ticket: ++ticketSeq.current, controller: new AbortController() };
    runs.current[id] = run;
    return run;
  }, []);

  const isLive = (id: string, run: Run) => runs.current[id] === run;

  const reportTask = useCallback(
    (id: string, run: Run, kind: TaskKind, current: number, total: number, ratio: number, phase?: string) => {
      if (runs.current[id] !== run) return;
      setTasks((prev) => {
        const before = prev[id];
        const floor = before && before.ticket === run.ticket ? before.ratio : 0;
        return {
          ...prev,
          [id]: { kind, current, total, phase, ticket: run.ticket, ratio: Math.min(1, Math.max(floor, ratio)) },
        };
      });
    },
    []
  );

  const endRun = useCallback((id: string, run: Run) => {
    if (runs.current[id] !== run) return;
    delete runs.current[id];
    setTasks((prev) => omit(prev, id));
  }, []);

  /** Corta la tarea de una sesión. Lo que ya terminó se queda en el documento. */
  const cancelTask = useCallback(
    (id: string) => {
      const run = runs.current[id];
      if (!run) return;
      run.controller.abort();
      delete runs.current[id];
      setTasks((prev) => omit(prev, id));
      say(id, 'info', 'Tarea cancelada. Lo que ya estaba hecho se conserva.');
    },
    [say]
  );

  /* ---- Autoguardado ---- */

  /** Páginas (y metadatos) cambiados desde el último guardado, por sesión. */
  const dirty = useRef<Record<string, { pages: Set<number>; meta: boolean }>>({});
  const flushing = useRef<Set<string>>(new Set());
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({});
  const [dirtyTick, setDirtyTick] = useState(0);

  const hasDirt = (id: string) => {
    const entry = dirty.current[id];
    return Boolean(entry && (entry.pages.size > 0 || entry.meta));
  };

  const markDirty = useCallback((id: string, pages: number[], meta = false) => {
    const entry = (dirty.current[id] ??= { pages: new Set(), meta: false });
    pages.forEach((n) => entry.pages.add(n));
    if (meta) entry.meta = true;
    setSaveStates((prev) => (prev[id] === 'pending' ? prev : { ...prev, [id]: 'pending' }));
    setDirtyTick((t) => t + 1);
  }, []);

  /**
   * Guarda lo pendiente de una sesión: solo las páginas tocadas y sin volver a
   * subir su imagen. Si falla, lo pendiente vuelve a la cola y nada se pierde.
   */
  const flush = useCallback(async (id: string) => {
    if (flushing.current.has(id)) return;
    const session = sessionsRef.current[id];
    const entry = dirty.current[id];
    if (!session?.libraryId || !entry || (entry.pages.size === 0 && !entry.meta)) return;

    const documentId = session.libraryId;
    const pages = [...entry.pages].sort((a, b) => a - b);
    const meta = entry.meta;
    entry.pages = new Set();
    entry.meta = false;

    flushing.current.add(id);
    setSaveStates((prev) => ({ ...prev, [id]: 'saving' }));
    let ok = false;
    try {
      if (meta) await updateDocumentMeta(documentId, sessionsRef.current[id] ?? session);
      for (const n of pages) {
        const current = sessionsRef.current[id];
        if (!current) break; // La sesión se cerró mientras se guardaba.
        const page = current.pages.find((p) => p.pageNumber === n);
        if (page) await savePage(documentId, page, false);
      }
      ok = true;
    } catch (err) {
      console.error('El autoguardado falló:', err);
      const back = (dirty.current[id] ??= { pages: new Set(), meta: false });
      pages.forEach((n) => back.pages.add(n));
      if (meta) back.meta = true;
    } finally {
      flushing.current.delete(id);
      if (sessionsRef.current[id]) {
        const left = hasDirt(id);
        setSaveStates((prev) => ({ ...prev, [id]: !ok ? 'error' : left ? 'pending' : 'saved' }));
        // Lo que cambió mientras se guardaba sale en la siguiente vuelta.
        if (ok && left) setDirtyTick((t) => t + 1);
      }
      if (ok) setBooksVersion((v) => v + 1);
    }
  }, []);

  /** Cuando una sesión estrena su sitio en la biblioteca, lo pendiente puede salir. */
  const filedKey = Object.values(sessions)
    .map((s) => `${s.id}:${s.libraryId ?? ''}`)
    .join('|');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      Object.keys(dirty.current).forEach((id) => void flush(id));
    }, AUTOSAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [dirtyTick, filedKey, flush]);

  /** Cerrar la pestaña con trabajo sin guardar o una tarea en marcha pide confirmación. */
  const unsafeToLeave =
    Object.keys(tasks).length > 0 || Object.values(saveStates).some((s) => s !== 'saved');
  useEffect(() => {
    if (!unsafeToLeave) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [unsafeToLeave]);

  /* ---- Ciclo de vida de las sesiones ---- */

  const forgetSession = useCallback((id: string) => {
    runs.current[id]?.controller.abort();
    delete runs.current[id];
    delete dirty.current[id];
    setTasks((prev) => omit(prev, id));
    setSaveStates((prev) => omit(prev, id));
    setRetired((prev) => omit(prev, id));
  }, []);

  /**
   * Pone una sesión delante. Las demás que ya están guardadas y quietas se
   * sueltan de memoria: abrirlas otra vez las trae intactas de la biblioteca.
   */
  const activate = useCallback(
    (id: string, extra?: DocumentState) => {
      const idle = (k: string) =>
        k !== id &&
        Boolean(sessionsRef.current[k]?.libraryId) &&
        !runs.current[k] &&
        !flushing.current.has(k) &&
        !hasDirt(k);
      const released = Object.keys(sessionsRef.current).filter(idle);
      released.forEach(forgetSession);
      setSessions((prev) => {
        const next = { ...prev };
        released.forEach((k) => delete next[k]);
        if (extra) next[extra.id] = extra;
        return next;
      });
      setActiveId(id);
      setSelectedCropId(null);
      setHoveredCropId(null);
    },
    [forgetSession]
  );

  /** El documento desapareció de la biblioteca: su sesión se cierra con él. */
  const closeSessions = useCallback(
    (match: (d: DocumentState) => boolean) => {
      const gone = Object.values(sessionsRef.current).filter(match).map((d) => d.id);
      if (gone.length === 0) return;
      gone.forEach(forgetSession);
      setSessions((prev) => {
        const next = { ...prev };
        gone.forEach((k) => delete next[k]);
        return next;
      });
      if (activeRef.current && gone.includes(activeRef.current)) setActiveId(null);
      const r = routeRef.current;
      if (r.name === 'document' && gone.some((k) => k === r.docId || sessionsRef.current[k]?.libraryId === r.docId)) {
        navigate(paths.library(), { replace: true });
      }
    },
    [forgetSession, navigate]
  );

  const page = doc?.pages.find((p) => p.pageNumber === doc.currentPage) ?? null;

  const patchPage = useCallback(
    (id: string, pageNumber: number, patch: (p: PageData) => PageData) => {
      updateSession(id, (d) => ({
        ...d,
        pages: d.pages.map((p) => (p.pageNumber === pageNumber ? patch(p) : p)),
      }));
      markDirty(id, [pageNumber]);
    },
    [updateSession, markDirty]
  );

  /** Any change to the regions invalidates the occlusion: it must be rebuilt. */
  const setPageCrops = useCallback(
    (id: string, pageNumber: number, crops: CropItem[]) => {
      const next = renumber(crops);
      patchPage(id, pageNumber, (p) => ({ ...p, crops: next, redactedDataUrl: undefined }));
    },
    [patchPage]
  );

  const handleUpdateCrops = useCallback(
    (crops: CropItem[]) => {
      if (!doc) return;
      setPageCrops(doc.id, doc.currentPage, crops);
    },
    [doc, setPageCrops]
  );

  /**
   * The automatic pass only fills pages that are still empty: regions that
   * someone already put on the bench are never overwritten.
   */
  const fillPageIfEmpty = useCallback(
    (id: string, pageNumber: number, crops: CropItem[]) => {
      const current = sessionsRef.current[id]?.pages.find((p) => p.pageNumber === pageNumber);
      if (!current || current.crops.length > 0) return;
      const next = renumber(crops);
      patchPage(id, pageNumber, (p) =>
        p.crops.length === 0 ? { ...p, crops: next, redactedDataUrl: undefined } : p
      );
    },
    [patchPage]
  );

  const pageRetired = doc && page ? (retired[doc.id]?.[page.pageNumber] ?? []) : [];

  const setPageRetired = (fn: (list: CropItem[]) => CropItem[]) => {
    if (!doc || !page) return;
    setRetired((prev) => ({
      ...prev,
      [doc.id]: { ...prev[doc.id], [page.pageNumber]: fn(prev[doc.id]?.[page.pageNumber] ?? []) },
    }));
  };

  const handleDeleteCrop = (cropId: string) => {
    if (!page) return;
    const victim = page.crops.find((c) => c.id === cropId);
    if (!victim) return;

    setPageRetired((list) => [...list.slice(-4), victim]);
    handleUpdateCrops(page.crops.filter((c) => c.id !== cropId));
    if (selectedCropId === cropId) setSelectedCropId(null);
    if (hoveredCropId === cropId) setHoveredCropId(null);
  };

  const handleRestoreCrop = (crop: CropItem) => {
    if (!page) return;
    setPageRetired((list) => list.filter((c) => c.id !== crop.id));
    handleUpdateCrops([...page.crops, crop]);
    setSelectedCropId(crop.id);
  };

  const handleAddCrop = () => {
    if (!page) return;
    const n = page.crops.length + 1;
    const crop: CropItem = {
      id: `crop_${Date.now()}`,
      pageNumber: page.pageNumber,
      fileName: `${String(n).padStart(2, '0')}_recorte.png`,
      type: 'table',
      label: `Recorte ${n}`,
      box: { x: 18, y: Math.min(70, 16 + n * 4), width: 62, height: 24 },
    };
    handleUpdateCrops([...page.crops, crop]);
    setSelectedCropId(crop.id);
  };

  const handleToggleBoilerplate = useCallback(() => {
    if (!activeId) return;
    updateSession(activeId, (d) => ({
      ...d,
      showBoilerplate: !d.showBoilerplate,
      pages: d.pages.map((p) => ({ ...p, redactedDataUrl: undefined })),
    }));
    markDirty(activeId, [], true);
  }, [activeId, updateSession, markDirty]);

  /** Cambiar de página reemplaza la entrada del historial: Atrás sale del documento, no recorre páginas. */
  const goToPage = useCallback(
    (pageNumber: number) => {
      if (!activeId) return;
      const current = sessionsRef.current[activeId];
      updateSession(activeId, (d) => ({ ...d, currentPage: pageNumber }));
      setSelectedCropId(null);
      setHoveredCropId(null);
      if (current && routeRef.current.name === 'document' && routeRef.current.view === 'bench') {
        navigate(paths.document(keyOf(current), 'bench', pageNumber), { replace: true });
      }
    },
    [activeId, updateSession, navigate]
  );

  const nextPage = useCallback(() => {
    if (doc && doc.currentPage < doc.totalPages) goToPage(doc.currentPage + 1);
  }, [doc, goToPage]);

  const prevPage = useCallback(() => {
    if (doc && doc.currentPage > 1) goToPage(doc.currentPage - 1);
  }, [doc, goToPage]);

  /* ---- Reconocimiento de regiones ---- */

  /**
   * The pass that starts by itself when a document lands on the bench. Every
   * page still without regions is asked for its tables, charts and figures,
   * one call at a time. It belongs to its session, not to the screen: leaving
   * the bench does not stop it, and its regions always land on their document.
   */
  const detectRegions = useCallback(
    async (
      id: string,
      run: Run,
      target: DocumentState,
      bands: BoilerplateBands | null,
      /** Tramo de la barra que ocupa esta pasada, tras el membrete. */
      base: number,
      share: number
    ) => {
      const pending = target.pages.filter((p) => p.crops.length === 0);
      if (pending.length === 0) return;

      const total = target.pages.length;
      let found = 0;
      let marked = 0;
      const failed: number[] = [];

      for (let i = 0; i < pending.length; i++) {
        const source = pending[i];
        if (!isLive(id, run)) return;
        // Una página que alguien marcó a mano mientras tanto ya no se pregunta.
        const latest = sessionsRef.current[id]?.pages.find((p) => p.pageNumber === source.pageNumber);
        if (!latest) return;
        reportTask(id, run, 'scan', i + 1, pending.length, base + ((i + 1) / pending.length) * share);
        if (latest.crops.length > 0) continue;

        say(id, 'info', `Reconociendo las áreas de la página ${source.pageNumber} de ${total}…`, true);

        try {
          const suggested = await requestPageRegions(source, run.controller.signal);
          if (!isLive(id, run)) return;
          // El membrete no es una figura: nunca se propone como región.
          const crops = dropBoilerplateCrops(suggested, bands);
          fillPageIfEmpty(id, source.pageNumber, crops);
          if (crops.length > 0) {
            found += crops.length;
            marked++;
          }
        } catch (err: any) {
          if (!isLive(id, run) || isAbort(err)) return;
          console.error(`Error detectando la página ${source.pageNumber}:`, err);
          failed.push(source.pageNumber);
        }
      }

      if (!isLive(id, run)) return;

      if (found === 0 && failed.length === 0) {
        say(
          id,
          'info',
          'No se encontraron tablas ni gráficos claros. Marca las regiones a mano arrastrando sobre la página.'
        );
        return;
      }

      const regions = `${found} ${found === 1 ? 'región propuesta' : 'regiones propuestas'}`;
      const scope = total === 1 ? 'en la página' : `en ${marked} de ${total} páginas`;
      const tail =
        failed.length === 0
          ? ''
          : ` Sin respuesta en ${failed.length === 1 ? 'la página' : 'las páginas'} ${failed.join(', ')}.`;
      say(id, failed.length > 0 ? 'error' : 'success', `${regions} ${scope}.${tail} Ajústalas antes de extraer.`);
    },
    [fillPageIfEmpty, reportTask, say]
  );

  /**
   * Everything that happens on its own when a document lands on the bench: the
   * letterheads and footers that repeat page after page, then the visual
   * regions. Both share one run, so one cancel stops the whole scan.
   */
  const scanDocument = useCallback(
    async (target: DocumentState, run: Run) => {
      const id = target.id;
      if (!isLive(id, run)) return;
      reportTask(id, run, 'scan', 0, target.pages.length, 0, 'Comparando membretes');

      // Las bandas se calculan aquí y se pasan al reconocimiento: el documento
      // del estado todavía no las tiene cuando la pasada empieza.
      let bands: BoilerplateBands | null = null;

      try {
        say(id, 'info', `Comparando el encabezado y el pie de las ${target.pages.length} páginas…`, true);

        try {
          bands = await detectBoilerplateBands(target.pages, (done, total) => {
            if (!isLive(id, run)) return;
            reportTask(id, run, 'scan', done, total, (done / total) * 0.45, 'Comparando membretes');
            say(id, 'info', `Comparando el encabezado y el pie · página ${done} de ${total}`, true);
          });
          if (!isLive(id, run)) return;
          if (bands) {
            const found = bands;
            updateSession(id, (d) => ({ ...d, boilerplate: found }));
            markDirty(id, [], true);
          }
        } catch (err) {
          // Sin esta comparación el documento sigue siendo extraíble a mano.
          console.error('No se pudieron comparar los encabezados y los pies:', err);
        }

        if (!isLive(id, run)) return;
        await detectRegions(id, run, target, bands, 0.45, 0.55);
      } finally {
        endRun(id, run);
      }
    },
    [detectRegions, reportTask, endRun, say, updateSession, markDirty]
  );

  /**
   * Los reconocimientos van de uno en uno: varios documentos a la vez
   * dispararían decenas de llamadas simultáneas al modelo. Mientras espera, la
   * tarea ya existe (se ve en la bandeja como «En cola») y se puede cancelar.
   */
  const scanQueue = useRef<Promise<void>>(Promise.resolve());
  const enqueueScan = useCallback(
    (target: DocumentState) => {
      const run = startRun(target.id);
      reportTask(target.id, run, 'scan', 0, 0, 0, 'En cola');
      scanQueue.current = scanQueue.current
        .then(() => (isLive(target.id, run) ? scanDocument(target, run) : undefined))
        .catch((err) => console.error('El reconocimiento en cola falló:', err));
    },
    [startRun, reportTask, scanDocument]
  );

  /**
   * Guarda un documento recién llegado en la biblioteca, en cuanto llega: así
   * aparece en la lista desde el principio y el autoguardado tiene dónde
   * escribir. Por Inicio estrena su propio libro; por «Añadir documentos» entra
   * en el libro abierto. Si la biblioteca no está conectada, el documento se
   * queda solo en el banco y no se avisa.
   */
  const fileDocument = useCallback(
    async (target: DocumentState, intoBookId?: string) => {
      try {
        const status = await libraryStatus();
        if (!status.connected) return;

        let book: { id: string; title: string } | null = null;
        if (!intoBookId) {
          const title = target.title.trim() || `Documento del ${new Date().toLocaleDateString('es')}`;
          book = await createBook(title, '');
          // La biblioteca recarga su lista en cuanto el libro existe.
          setBooksVersion((v) => v + 1);
        }
        const bookId = book?.id ?? intoBookId!;
        const documentId = await saveDocument(bookId, target, (done, total) =>
          say(target.id, 'info', `Guardando «${target.title}» en la biblioteca · página ${done} de ${total}…`, true)
        );
        // Desde aquí el autoguardado sabe dónde escribir. Lo que se marcó
        // mientras se subían las páginas sigue pendiente y sale enseguida.
        updateSession(target.id, (d) => ({ ...d, libraryId: documentId, bookId }));
        // La dirección provisional pasa a ser la definitiva, que sobrevive a una recarga.
        const r = routeRef.current;
        if (r.name === 'document' && r.docId === target.id) {
          navigate(paths.document(documentId, r.view, r.page), { replace: true });
        }
        setSaveStates((prev) => (prev[target.id] ? prev : { ...prev, [target.id]: 'saved' }));
        setBooksVersion((v) => v + 1);
        const pages = `${target.totalPages} ${target.totalPages === 1 ? 'página' : 'páginas'}`;
        say(
          target.id,
          'success',
          book
            ? `Libro «${book.title}» creado con el documento (${pages}). Los cambios se guardan solos.`
            : `Guardado en la biblioteca (${pages}). Los cambios se guardan solos.`
        );
      } catch (err: any) {
        console.error('No se pudo archivar el documento:', err);
        notify('error', `No se pudo guardar «${target.title}» en la biblioteca: ${err?.message ?? err}`);
      }
    },
    [notify, say, updateSession, navigate]
  );

  /**
   * Un documento recién llegado, venga de Inicio o de «Añadir documentos»: se
   * abre como sesión, se guarda en la biblioteca y su reconocimiento entra en la
   * cola. Con `show`, además se pone delante en el banco para ver cómo avanza.
   */
  const startDocument = useCallback(
    (next: DocumentState, options: { show: boolean; bookId?: string }) => {
      if (options.show) {
        activate(next.id, next);
        // Hasta que se archive, su dirección es la provisional.
        navigate(paths.document(next.id));
        setStatus(null);
      } else {
        setSessions((prev) => ({ ...prev, [next.id]: next }));
      }
      enqueueScan(next);
      void fileDocument(next, options.bookId);
    },
    [activate, navigate, enqueueScan, fileDocument]
  );

  /** Por Inicio: el documento se abre en el banco y estrena su propio libro. */
  const handleDocumentLoaded = useCallback(
    (next: DocumentState) => startDocument(next, { show: true }),
    [startDocument]
  );

  /** Vuelve a una sesión abierta, tal como se dejó. */
  const resumeSession = useCallback(
    (id: string, pageNumber?: number) => {
      const session = sessionsRef.current[id];
      if (session) navigate(paths.document(keyOf(session), 'bench', pageNumber));
    },
    [navigate]
  );

  /* ---- La ruta del documento ---- */

  const routeDocId = route.name === 'document' ? route.docId : null;
  const routePage = route.name === 'document' ? route.page : undefined;
  const routeSession = routeDocId
    ? (Object.values(sessions).find((s) => s.id === routeDocId || s.libraryId === routeDocId) ?? null)
    : null;
  /** El documento de la ruta que no se pudo abrir (borrado, o provisional tras recargar). */
  const [missingDoc, setMissingDoc] = useState<string | null>(null);

  /**
   * Una ruta de documento pone delante su sesión; si no hay ninguna abierta, lo
   * trae de la biblioteca. Así un enlace o una recarga llevan al mismo sitio.
   */
  useEffect(() => {
    if (!routeDocId) return;
    const open = Object.values(sessionsRef.current).find(
      (s) => s.id === routeDocId || s.libraryId === routeDocId
    );
    if (open) {
      if (activeRef.current !== open.id) activate(open.id);
      return;
    }

    let alive = true;
    setMissingDoc(null);
    openDocument(routeDocId)
      .then((loaded) => {
        if (!alive) return;
        const already = Object.values(sessionsRef.current).find((s) => s.libraryId === loaded.libraryId);
        if (already) {
          activate(already.id);
          return;
        }
        activate(loaded.id, loaded);
        setSaveStates((prev) => ({ ...prev, [loaded.id]: 'saved' }));
      })
      .catch((err) => {
        if (!alive) return;
        console.error('No se pudo abrir el documento de la ruta:', err);
        setMissingDoc(routeDocId);
      });
    return () => {
      alive = false;
    };
  }, [routeDocId, routeSession?.id, activate]);

  /** `?pagina=` lleva al banco a esa página. */
  useEffect(() => {
    if (!routeSession || !routePage) return;
    const n = Math.min(Math.max(1, routePage), routeSession.totalPages);
    if (routeSession.currentPage !== n) updateSession(routeSession.id, (d) => ({ ...d, currentPage: n }));
  }, [routeSession?.id, routePage, updateSession]);

  /** The button: recognition on demand, for the page in front of the user. */
  const handleAutoDetect = async () => {
    if (!doc || !page) return;
    const id = doc.id;
    const pageNumber = page.pageNumber;
    const run = startRun(id);
    reportTask(id, run, 'detect', 1, 1, 0.5);
    say(id, 'info', `Buscando tablas, gráficos y figuras en la página ${pageNumber}…`, true);

    try {
      const suggested = await requestPageRegions(page, run.controller.signal);
      if (!isLive(id, run)) return;
      const session = sessionsRef.current[id];
      const crops = dropBoilerplateCrops(suggested, session?.boilerplate, session?.showBoilerplate);

      if (crops.length > 0) {
        setPageCrops(id, pageNumber, crops);
        say(
          id,
          'success',
          `${crops.length} ${crops.length === 1 ? 'región propuesta' : 'regiones propuestas'} en la página ${pageNumber}. Ajústalas antes de extraer.`
        );
      } else {
        say(
          id,
          'info',
          'No se encontraron tablas ni gráficos claros. Márcalos a mano arrastrando sobre la página.'
        );
      }
    } catch (err: any) {
      if (!isLive(id, run) || isAbort(err)) return;
      console.error('Error en la detección:', err);
      say(id, 'error', `No se pudo detectar: ${err.message}. Puedes marcar las regiones a mano.`);
    } finally {
      endRun(id, run);
    }
  };

  const extractPage = async (owner: DocumentState, source: PageData, signal: AbortSignal): Promise<PageData> => {
    // The repeated letterhead is wiped off the sheet before the model reads it.
    const { updatedCrops, redactedDataUrl } = await processPageCrops(source, {
      blankBands: blankBandsOf(owner.boilerplate, owner.showBoilerplate),
    });

    const response = await fetch('/api/extract-markdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        pageNumber: source.pageNumber,
        mainImageBase64: redactedDataUrl,
        crops: updatedCrops.map((c) => ({
          fileName: c.fileName,
          type: c.type,
          label: c.label,
          dataUrl: c.dataUrl,
        })),
        customPrompt:
          'Extrae la información de estas imágenes en formato Markdown. Se adjuntan los recortes para los espacios donde se deberá incluir el contenido de los mismos (esto puede ser una tabla, un gráfico o una imagen).',
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `El servidor respondió ${response.status}`);
    }

    const data = await response.json();
    return {
      ...source,
      crops: updatedCrops,
      redactedDataUrl,
      markdownResult: data.markdown || '',
      extractedAt: new Date().toISOString(),
    };
  };

  const handleExtractPage = async (pageNumber?: number) => {
    if (!doc) return;
    const id = doc.id;
    const n = pageNumber ?? doc.currentPage;
    const run = startRun(id);
    reportTask(id, run, 'extract', 1, 1, 0.5);
    say(id, 'info', `Recortando, ocluyendo y enviando la página ${n} al modelo…`, true);

    try {
      const owner = sessionsRef.current[id];
      const source = owner?.pages.find((p) => p.pageNumber === n);
      if (!owner || !source) return;
      const result = await extractPage(owner, source, run.controller.signal);
      if (!isLive(id, run)) return;
      patchPage(id, n, () => result);
      say(id, 'success', `Página ${n} extraída.`);
    } catch (err: any) {
      if (!isLive(id, run) || isAbort(err)) return;
      console.error('Error en la extracción:', err);
      say(id, 'error', `La extracción de la página ${n} falló: ${err.message}`);
    } finally {
      endRun(id, run);
    }
  };

  const handleExtractAllPages = async () => {
    if (!doc) return;
    const id = doc.id;
    const run = startRun(id);
    const total = doc.pages.length;
    let done = 0;

    try {
      for (let i = 0; i < total; i++) {
        if (!isLive(id, run)) return;
        const owner = sessionsRef.current[id];
        if (!owner) return;
        const source = owner.pages[i];
        reportTask(id, run, 'extract', i + 1, total, (i + 1) / total);
        say(id, 'info', `Extrayendo página ${source.pageNumber} de ${total}…`, true);
        const result = await extractPage(owner, source, run.controller.signal);
        if (!isLive(id, run)) return;
        patchPage(id, source.pageNumber, () => result);
        done++;
      }
      say(id, 'success', `Documento completo extraído: ${total} páginas.`);
    } catch (err: any) {
      if (!isLive(id, run) || isAbort(err)) return;
      console.error('Error en la extracción por lotes:', err);
      say(
        id,
        'error',
        `Se detuvo en la página ${done + 1} de ${total}: ${err.message}. Las ${done} anteriores se conservan.`
      );
    } finally {
      endRun(id, run);
    }
  };

  /* ---- Lo que ven la cabecera y la biblioteca ---- */

  const summaries: SessionSummary[] = useMemo(
    () =>
      Object.values(sessions).map((s) => ({
        id: s.id,
        libraryId: s.libraryId,
        bookId: s.bookId,
        title: s.title,
        active: s.id === activeId,
        task: tasks[s.id],
        save: saveStates[s.id],
      })),
    [sessions, activeId, tasks, saveStates]
  );

  const activeTask = activeId ? tasks[activeId] : undefined;
  const isAutoDetecting = activeTask?.kind === 'scan' || activeTask?.kind === 'detect';
  const isProcessing = activeTask?.kind === 'extract';
  const barRatio = activeTask?.ratio ?? 0;

  /* ---- Render ---- */

  const shell = (children: React.ReactNode) => (
    <ThemeContext.Provider value={theme}>
      <div className="flex h-screen flex-col overflow-hidden bg-stage text-ink antialiased">
        <Rail
          document={doc}
          currentView={route.name === 'home' ? 'home' : 'library'}
          onSwitchView={(v) => navigate(v === 'home' ? paths.home() : paths.library(doc?.bookId))}
          theme={theme}
          onToggleTheme={toggleTheme}
          sessions={summaries}
          onCancelTask={cancelTask}
          onOpenSession={(id) => resumeSession(id)}
        />

        {activeTask && (
          <progress
            className="meter flex-shrink-0"
            style={{ blockSize: 1 }}
            max={1}
            value={barRatio}
            aria-label={taskLabel(activeTask)}
          />
        )}

        {status && (
          <div
            role={status.type === 'error' ? 'alert' : 'status'}
            className="anim-in pointer-events-none fixed top-[4.25rem] right-3 z-50 max-w-[24rem] md:right-4"
          >
            <div
              className="pointer-events-auto flex items-start gap-2 px-3 py-2.5 text-[0.8125rem] leading-snug"
              style={{
                background: 'var(--chassis-3)',
                borderLeft: `1px solid ${
                  status.type === 'success'
                    ? 'var(--ok)'
                    : status.type === 'error'
                      ? 'var(--bad)'
                      : 'var(--lamp)'
                }`,
                borderRadius: 5,
                boxShadow: 'var(--lift-2)',
              }}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: 'var(--ok)' }} />
              ) : status.type === 'error' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: 'var(--bad)' }} />
              ) : (
                <Info className="anim-pulse mt-0.5 h-4 w-4 flex-shrink-0" style={{ color: 'var(--lamp)' }} />
              )}
              <p className="flex-1 text-ink-2">{status.text}</p>
              <button
                onClick={() => setStatus(null)}
                className="-mt-0.5 -mr-1 p-1 text-ink-4 transition-colors hover:text-ink"
                aria-label="Descartar aviso"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</main>
      </div>
    </ThemeContext.Provider>
  );

  if (route.name === 'home') {
    return shell(
      <div className="flex-1 overflow-y-auto">
        <Intake onDocumentLoaded={handleDocumentLoaded} />
      </div>
    );
  }

  if (route.name === 'notFound' || (routeDocId && missingDoc === routeDocId && !routeSession)) {
    return shell(
      <div className="stage flex min-h-0 flex-1 items-center justify-center px-5 text-center">
        <div className="max-w-[28rem]">
          <p className="text-ink">
            {route.name === 'notFound' ? 'Esta dirección no existe.' : 'Este documento no se pudo abrir.'}
          </p>
          <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-2">
            {route.name === 'notFound'
              ? 'Vuelve a Inicio o a la biblioteca.'
              : 'Puede que se haya eliminado, o que fuera un documento sin guardar de una sesión anterior.'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button className="btn" onClick={() => navigate(paths.home())}>
              Inicio
            </button>
            <button className="btn btn-lamp" onClick={() => navigate(paths.library())}>
              Biblioteca
            </button>
          </div>
        </div>
      </div>
    );
  }

  /** El documento de la ruta ya está delante (y no el anterior, en el instante del cambio). */
  const routeReady = Boolean(routeSession && doc && routeSession.id === doc.id);

  if (route.name === 'document' && route.view === 'export' && routeReady && doc) {
    return shell(
      <DocumentView
        document={doc}
        isProcessing={isProcessing}
        onGoToPageOnBench={(n) => navigate(paths.document(keyOf(doc), 'bench', n))}
        onExtractPageAgain={(n) => {
          navigate(paths.document(keyOf(doc), 'bench', n));
          void handleExtractPage(n);
        }}
      />
    );
  }

  /**
   * El banco del documento de la ruta. Vive dentro de la biblioteca, venga el
   * documento de Inicio o de la lista de un libro.
   */
  const bench = doc ? (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Barra del banco: el pliego se navega aquí y las acciones de la página
          viven a su derecha, como el submenú de la vista de documento. */}
      {page && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-chassis px-3 py-2 md:px-4">
          <div className="flex items-center gap-1">
            <button
              className="btn btn-sq btn-ghost"
              onClick={prevPage}
              disabled={doc.currentPage <= 1}
              title="Página anterior (←)"
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="t-figure px-1 text-[0.8125rem] tabular-nums">
              <span className="font-semibold text-ink">
                {String(doc.currentPage).padStart(2, '0')}
              </span>
              <span className="mx-1 text-ink-4">/</span>
              <span className="text-ink-3">{String(doc.totalPages).padStart(2, '0')}</span>
            </div>
            <button
              className="btn btn-sq btn-ghost"
              onClick={nextPage}
              disabled={doc.currentPage >= doc.totalPages}
              title="Página siguiente (→)"
              aria-label="Página siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="t-label hidden text-ink-3 md:inline">Página</span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="t-meta hidden text-ink-3 sm:inline">
              {page.crops.length === 0
                ? 'sin regiones marcadas'
                : `${page.crops.length} ${page.crops.length === 1 ? 'región' : 'regiones'} · 1 llamada`}
            </span>

            <button
              className="btn"
              onClick={handleExtractAllPages}
              disabled={isProcessing || isAutoDetecting || doc.totalPages < 2}
              title={
                isAutoDetecting
                  ? 'Esperando a que termine el reconocimiento de áreas'
                  : 'Extraer todas las páginas del documento, una tras otra'
              }
            >
              {activeTask && activeTask.kind !== 'detect' ? taskLabel(activeTask) : 'Extraer todo'}
            </button>

            {activeTask && (
              <button
                className="btn btn-ghost"
                onClick={() => cancelTask(doc.id)}
                title="Detener la tarea en curso. Lo que ya terminó se conserva."
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancelar</span>
              </button>
            )}

            <button
              className="btn btn-lamp"
              onClick={() => void handleExtractPage()}
              disabled={isProcessing || isAutoDetecting}
              title={
                isAutoDetecting
                  ? 'Esperando a que termine el reconocimiento de áreas'
                  : `Recortar, ocluir y enviar la página ${page.pageNumber}`
              }
            >
              {isProcessing ? (
                <RefreshCw className="anim-spin h-3.5 w-3.5" />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2"
                  style={{ background: 'currentColor' }}
                />
              )}
              <span>
                {isProcessing
                  ? 'Extrayendo…'
                  : page.markdownResult
                    ? `Volver a extraer pág. ${page.pageNumber}`
                    : `Extraer página ${page.pageNumber}`}
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {doc.totalPages > 1 && (
          <PageRibbon pages={doc.pages} currentPage={doc.currentPage} onSelectPage={goToPage} />
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {page && (
            <>
              <Stage
                page={page}
                totalPages={doc.totalPages}
                hoveredCropId={hoveredCropId}
                selectedCropId={selectedCropId}
                onSelectCrop={setSelectedCropId}
                onHoverCrop={setHoveredCropId}
                onUpdateCrops={handleUpdateCrops}
                onDeleteCrop={handleDeleteCrop}
                onNextPage={nextPage}
                onPrevPage={prevPage}
                onAutoDetect={handleAutoDetect}
                isAutoDetecting={isAutoDetecting}
                isProcessing={isProcessing}
                boilerplate={doc.boilerplate ?? null}
                showBoilerplate={Boolean(doc.showBoilerplate)}
                onToggleBoilerplate={handleToggleBoilerplate}
              />

              <CropRegister
                crops={page.crops}
                retired={pageRetired}
                selectedCropId={selectedCropId}
                hoveredCropId={hoveredCropId}
                onSelectCrop={setSelectedCropId}
                onHoverCrop={setHoveredCropId}
                onUpdateCrops={handleUpdateCrops}
                onDeleteCrop={handleDeleteCrop}
                onRestoreCrop={handleRestoreCrop}
                onAddCrop={handleAddCrop}
              />
            </>
          )}
        </div>
      </div>
    </div>
  ) : null;

  const inDocument = route.name === 'document';
  const libraryBookId = route.name === 'library' ? route.bookId : undefined;
  const libraryTab: LibraryTab = route.name === 'library' ? route.tab : 'documents';
  const documentPane: DocumentPane =
    route.name === 'document' && route.view !== 'export' ? route.view : 'bench';

  return shell(
    <Library
      currentDocument={inDocument ? (routeReady ? doc : null) : doc}
      onNotify={notify}
      bench={inDocument && routeReady ? bench : null}
      benchLoading={inDocument && !routeReady}
      // Volver a la lista no cierra nada: la sesión sigue abierta detrás.
      onBackToList={() => navigate(paths.library(doc?.bookId))}
      refreshKey={booksVersion}
      bookId={libraryBookId}
      tab={libraryTab}
      pane={documentPane}
      onSelectBook={(id, replace) => navigate(paths.library(id, libraryTab), { replace })}
      onSelectTab={(tab) => navigate(paths.library(libraryBookId, tab))}
      onSelectPane={(pane) =>
        doc && navigate(paths.document(keyOf(doc), pane, pane === 'bench' ? doc.currentPage : undefined))
      }
      onOpenDocumentView={() => doc && navigate(paths.document(keyOf(doc), 'export'))}
      onOpenDocument={(libraryId, pageNumber) => navigate(paths.document(libraryId, 'bench', pageNumber))}
      sessions={summaries}
      onOpenSession={(id) => resumeSession(id)}
      onCancelTask={cancelTask}
      onRetrySave={() => setDirtyTick((t) => t + 1)}
      onFiled={(documentId, bookId) => {
        if (!activeId) return;
        // Desde ahora el autoguardado escribe en ese registro.
        updateSession(activeId, (d) => ({ ...d, libraryId: documentId, bookId }));
        setSaveStates((prev) => ({ ...prev, [activeId]: prev[activeId] ?? 'saved' }));
      }}
      onImportDocument={(imported, bookId, show) => startDocument(imported, { show, bookId })}
      onDocumentRemoved={(libraryId) => closeSessions((d) => d.libraryId === libraryId)}
      onBookRemoved={(bookId) => closeSessions((d) => d.bookId === bookId)}
    />
  );
}
