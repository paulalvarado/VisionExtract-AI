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
  extractedMarkdown?: string;
  createdAt: string;
}

export interface AutoDetectSuggestion {
  id: string;
  type: VisualElementType;
  label: string;
  box: BoundingBox;
}

export interface ExtractionResponse {
  markdown: string;
  pageNumber: number;
  cropsProcessed: number;
}
