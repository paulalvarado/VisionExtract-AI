import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PageData } from '../types';
import { yieldToMain } from './yieldToMain';

type PdfJs = typeof import('pdfjs-dist');

/**
 * pdf.js pesa cientos de KB: se descarga la primera vez que llega un PDF, no
 * al abrir la aplicación.
 */
let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist').then((pdfjsLib) => {
    /**
     * The worker must come from our own origin. A cross-origin Worker is refused by
     * the browser, and pdf.js then falls back to running the whole rasterization on
     * the main thread: the interface freezes and a long document looks hung.
     */
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
    return pdfjsLib;
  });
  return pdfjsPromise;
}

/**
 * A page is rasterized at twice its natural size for legibility, but never past
 * these limits. A scanned sheet or a plan drawing can declare an enormous page
 * box, and a canvas that large either takes minutes in `toDataURL` or is
 * refused outright by the browser — which is what a silent hang looks like.
 */
const TARGET_SCALE = 2;
const MAX_PIXELS = 12_000_000;
const MAX_EDGE = 8_000;

/** Opening a damaged or very large file should fail loudly, not wait forever. */
const OPEN_TIMEOUT_MS = 90_000;

export interface PdfProgress {
  /** `read` while the file is being parsed, `raster` once pages are drawing. */
  phase: 'read' | 'raster';
  done: number;
  total: number;
}

function scaleFor(page: { getViewport: (o: { scale: number }) => { width: number; height: number } }) {
  const { width, height } = page.getViewport({ scale: 1 });
  if (!(width > 0 && height > 0)) return TARGET_SCALE;
  // The floor only guards against a zero or negative scale. It must stay well
  // below the budget above, or a large enough page box would sail past it.
  return Math.max(
    0.02,
    Math.min(
      TARGET_SCALE,
      MAX_EDGE / Math.max(width, height),
      Math.sqrt(MAX_PIXELS / (width * height))
    )
  );
}

async function openDocument(data: ArrayBuffer, onProgress?: (p: PdfProgress) => void) {
  const pdfjsLib = await loadPdfJs();
  const task = pdfjsLib.getDocument({ data });

  // Without a handler pdf.js waits on this callback, and the interface sits on
  // "separando las páginas" with nothing to show for it.
  (task as any).onPassword = () => {
    task.destroy();
    throw new Error('El PDF está protegido con contraseña. Quítasela y vuelve a cargarlo.');
  };

  (task as any).onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
    if (total > 0) onProgress?.({ phase: 'read', done: loaded, total });
  };

  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      task.destroy();
      reject(
        new Error(
          'El PDF tardó demasiado en abrirse. Puede estar dañado o ser muy pesado; prueba a dividirlo.'
        )
      );
    }, OPEN_TIMEOUT_MS);
  });

  try {
    return await Promise.race([task.promise, timeout]);
  } finally {
    if (timer !== undefined) window.clearTimeout(timer);
  }
}

/**
 * Loads a PDF file and renders all pages as image data URLs. `onProgress`
 * reports the read and then every finished page, because a long document takes
 * a while and silence reads as a hang.
 */
export async function convertPdfToImages(
  file: File,
  onProgress?: (done: number, total: number, phase?: PdfProgress['phase']) => void
): Promise<PageData[]> {
  const report = (p: PdfProgress) => onProgress?.(p.done, p.total, p.phase);

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await openDocument(arrayBuffer, report);

  const totalPages = pdf.numPages;
  const pages: PageData[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: scaleFor(page) });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('El navegador no pudo crear un lienzo para dibujar la página.');

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    // A canvas past the browser's limit comes back with zero size instead of
    // throwing, and every later step then works on nothing.
    if (canvas.width === 0 || canvas.height === 0) {
      throw new Error(`La página ${pageNum} es demasiado grande para rasterizarla en este navegador.`);
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas: canvas as any,
    } as any).promise;

    const dataUrl = canvas.toDataURL('image/png');
    if (!dataUrl || dataUrl.length < 32) {
      throw new Error(`No se pudo convertir la página ${pageNum} en imagen; puede que ocupe demasiado.`);
    }

    pages.push({
      pageNumber: pageNum,
      dataUrl,
      width: canvas.width,
      height: canvas.height,
      crops: [],
    });

    // The sheet is already rasterized: its resources are no longer needed.
    page.cleanup();
    // Free the backing store now rather than at the next collection.
    canvas.width = 0;
    canvas.height = 0;

    report({ phase: 'raster', done: pageNum, total: totalPages });
    // Let the browser paint between pages; a tight await loop starves the UI.
    await yieldToMain();
  }

  await (pdf as any).cleanup?.();
  return pages;
}
