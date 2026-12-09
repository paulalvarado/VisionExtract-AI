export type VisualElementType = 'table' | 'chart' | 'image';

export interface BoundingBox {
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  width: number; // percentage 0-100
  height: number; // percentage 0-100
}

export interface CropItem {
  id: string;
  pageNumber: number;
  fileName: string; // e.g., '01_recorte.png'
  type: VisualElementType;
  label: string; // e.g., 'Tabla de Ingresos 2024'
  box: BoundingBox;
  dataUrl?: string; // High-res cropped image base64
  detectedAutomatically?: boolean;
}

export interface PageData {
  pageNumber: number;
  dataUrl: string; // Original full page image
  width: number;
  height: number;
  crops: CropItem[];
  redactedDataUrl?: string; // Main image with blanked cutout spaces and filename labels
  markdownResult?: string;
  isProcessing?: boolean;
  extractionError?: string;
  extractedAt?: string;
}

export interface DocumentState {
  id: string;
  title: string;
  totalPages: number;
  currentPage: number;
  pages: PageData[];
  boilerplate?: BoilerplateBands;
  /**
   * Repeated letterheads and footers are removed by default. Turn this on to
   * put them back for a document where the band carries something the reader
   * actually needs.
   */
  showBoilerplate?: boolean;
  /** Set once the document has been filed in a book, so it is updated, not cloned. */
  libraryId?: string;
  /** The book it was filed in, so the library can show the right list on return. */
  bookId?: string;
  extractedMarkdown?: string;
  createdAt: string;
}

export interface AutoDetectSuggestion {
  id: string;
  type: VisualElementType;
  label: string;
  box: BoundingBox;
}

/**
 * A crop as the Markdown references it. The model writes `01_recorte.png` in the
 * body, so the filename is the only bridge back to the pixels.
 */
export interface MarkdownAsset {
  fileName: string;
  dataUrl?: string;
  label: string;
  type: VisualElementType;
  pageNumber: number;
}

/** A horizontal band of the page, in percentages of its height. */
export interface BoilerplateBand {
  top: number;
  height: number;
}

/**
 * Letterhead and footer that repeat page after page. Detected by comparing the
 * bands themselves, so a varying page number keeps a band out of this list.
 */
export interface BoilerplateBands {
  header?: BoilerplateBand;
  footer?: BoilerplateBand;
  comparedPages: number;
  repeatedOn: number;
}

export interface ExtractionResponse {
  markdown: string;
  pageNumber: number;
  cropsProcessed: number;
}
