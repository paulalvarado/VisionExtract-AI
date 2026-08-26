import * as pdfjsLib from 'pdfjs-dist';
import { PageData } from '../types';

// Configure pdfjs worker
if (typeof window !== 'undefined' && 'Worker' in window) {
  // Use official unpkg CDN matching pdfjs version for reliable standalone web worker execution
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

/**
 * Loads a PDF file and renders all pages as high-resolution image data URLs
 */
export async function convertPdfToImages(file: File): Promise<PageData[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const pages: PageData[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    
    // Scale 2.0 for crisp, high-quality OCR and visual extraction
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Canvas 2D context creation failed');
    }

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    // Fill white background before rendering
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport: viewport,
      canvas: canvas as any,
    } as any).promise;

    const dataUrl = canvas.toDataURL('image/png', 0.95);

    pages.push({
      pageNumber: pageNum,
      dataUrl,
      width: viewport.width,
      height: viewport.height,
      crops: [],
    });
  }

  return pages;
}
