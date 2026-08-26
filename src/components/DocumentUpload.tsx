import React, { useState, useRef } from 'react';
import { UploadCloud, FileText, Sparkles, Table, BarChart2, Image as ImageIcon, ArrowRight, ShieldCheck } from 'lucide-react';
import { convertPdfToImages } from '../utils/pdfHelper';
import { generateSampleDocument } from '../utils/sampleDocGenerator';
import { DocumentState } from '../types';

interface DocumentUploadProps {
  onDocumentLoaded: (doc: DocumentState) => void;
}

export const DocumentUpload: React.FC<DocumentUploadProps> = ({ onDocumentLoaded }) => {
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file) return;
    setError(null);
    setIsLoading(true);

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        setLoadingStep('Dividiendo páginas del PDF y rasterizando a imágenes...');
        const pages = await convertPdfToImages(file);

        if (pages.length === 0) {
          throw new Error('No se pudieron extraer páginas del documento PDF.');
        }

        const doc: DocumentState = {
          id: `doc_${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, ''),
          totalPages: pages.length,
          currentPage: 1,
          pages,
          createdAt: new Date().toISOString(),
        };

        onDocumentLoaded(doc);
      } else if (file.type.startsWith('image/')) {
        setLoadingStep('Procesando imagen del documento...');
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;
          const img = new Image();
          img.onload = () => {
            const doc: DocumentState = {
              id: `doc_${Date.now()}`,
              title: file.name.replace(/\.[^/.]+$/, ''),
              totalPages: 1,
              currentPage: 1,
              pages: [
                {
                  pageNumber: 1,
                  dataUrl,
                  width: img.naturalWidth,
                  height: img.naturalHeight,
                  crops: [],
                },
              ],
              createdAt: new Date().toISOString(),
            };
            onDocumentLoaded(doc);
          };
          img.src = dataUrl;
        };
        reader.readAsDataURL(file);
      } else {
        throw new Error('Por favor selecciona un archivo PDF o una imagen (PNG, JPG).');
      }
    } catch (err: any) {
      console.error('Error al cargar archivo:', err);
      setError(err?.message || 'Error al procesar el archivo. Prueba con otro documento.');
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const loadSampleDoc = () => {
    setIsLoading(true);
    setLoadingStep('Generando documento de ejemplo interactivo con tablas y gráficos...');
    setTimeout(() => {
      const samplePages = generateSampleDocument();
      const doc: DocumentState = {
        id: `sample_${Date.now()}`,
        title: 'Reporte Financiero y Diagrama de Flujo 2025',
        totalPages: samplePages.length,
        currentPage: 1,
        pages: samplePages,
        createdAt: new Date().toISOString(),
      };
      onDocumentLoaded(doc);
      setIsLoading(false);
      setLoadingStep('');
    }, 600);
  };

  return (
    <div id="document-upload-screen" className="min-h-full flex items-center justify-center p-6 bg-slate-950 text-slate-200">
      <div className="max-w-3xl w-full">
        {/* Main Card */}
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden p-8 md:p-12 text-slate-200">
          {/* Header */}
          <div className="text-center max-w-xl mx-auto mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/80 border border-indigo-500/30 text-indigo-400 text-xs font-bold mb-3 shadow-xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Extracción Inteligente de PDFs con Gemini AI</span>
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight mb-3">
              DocVisual AI Extractor
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Ingresa un PDF. El sistema divide las páginas en imágenes, detecta áreas visuales (tablas, gráficos y figuras), crea los recortes con oclusión rotulada y genera un documento Markdown estructurado con sintaxis Mermaid.
            </p>
          </div>

          {/* Drag and Drop Zone */}
          <div
            id="pdf-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 md:p-10 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-indigo-500 bg-indigo-950/40 scale-[1.01]'
                : 'border-slate-700 bg-slate-800/40 hover:bg-slate-800/70 hover:border-indigo-500/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf,image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFile(e.target.files[0]);
                }
              }}
            />

            {isLoading ? (
              <div className="py-6 flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-indigo-400/20 border-t-indigo-500 rounded-full animate-spin" />
                <p className="text-sm font-semibold text-white">{loadingStep}</p>
                <p className="text-xs text-slate-400">Optimizando imágenes para máxima legibilidad de IA...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shadow-lg">
                  <UploadCloud className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <p className="text-base font-bold text-white">
                    Arrastra y suelta tu archivo PDF aquí
                  </p>
                  <p className="text-xs text-slate-400">
                    o haz clic para explorar tus archivos (Soporta PDF, PNG, JPG)
                  </p>
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-rose-950/60 border border-rose-800/60 rounded-xl text-xs text-rose-300 text-center">
              {error}
            </div>
          )}

          {/* Sample Document Action */}
          <div className="mt-6 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Procesamiento seguro y local en tu navegador</span>
            </div>

            <button
              id="load-sample-doc-btn"
              type="button"
              onClick={loadSampleDoc}
              disabled={isLoading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-indigo-500/40 bg-indigo-950/40 hover:bg-indigo-900/60 text-indigo-300 hover:text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>Probar con PDF de Ejemplo (Reporte + Gráficos)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Feature Highlights Grid */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60">
              <div className="flex items-center gap-2 font-bold text-xs text-slate-200 mb-1">
                <Table className="w-4 h-4 text-emerald-400" />
                <span>Tablas a Markdown</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Detecta y extrae tablas complejas en formato estándar GFM con encabezados y metadatos.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60">
              <div className="flex items-center gap-2 font-bold text-xs text-slate-200 mb-1">
                <BarChart2 className="w-4 h-4 text-blue-400" />
                <span>Gráficos a Mermaid</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Recrea gráficos estadísticos y flujos en código Mermaid o descripciones exhaustivas de datos.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-800/50 border border-slate-700/60">
              <div className="flex items-center gap-2 font-bold text-xs text-slate-200 mb-1">
                <ImageIcon className="w-4 h-4 text-purple-400" />
                <span>Recorte & Oclusión</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Genera la imagen en blanco con rótulos tipo '01_recorte.png' y asocia los recortes a la IA.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
