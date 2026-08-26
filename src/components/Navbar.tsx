import React from 'react';
import { 
  Sparkles, 
  Database, 
  UploadCloud, 
  Play, 
  Layers, 
  RefreshCw,
} from 'lucide-react';
import { DocumentState } from '../types';

interface NavbarProps {
  document: DocumentState | null;
  currentView: 'editor' | 'database';
  onSwitchView: (view: 'editor' | 'database') => void;
  onExtractCurrentPage: () => void;
  onExtractAllPages: () => void;
  onUploadNew: () => void;
  isProcessing: boolean;
  processingProgress?: { current: number; total: number } | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  document,
  currentView,
  onSwitchView,
  onExtractCurrentPage,
  onExtractAllPages,
  onUploadNew,
  isProcessing,
  processingProgress,
}) => {
  const currentPageData = document?.pages.find((p) => p.pageNumber === document.currentPage);
  const isCurrentPageExtracted = Boolean(currentPageData?.markdownResult);
  const totalExtracted = document?.pages.filter((p) => Boolean(p.markdownResult)).length || 0;

  return (
    <header className="bg-slate-900 border-b border-slate-800 px-6 py-3 sticky top-0 z-30 shadow-xl text-slate-200">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        {/* Brand & Document Info */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-900/30">
            V
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-base font-semibold tracking-tight text-white">
                Vision<span className="text-indigo-400">Extract</span> AI
              </h1>
              <span className="px-2 py-0.5 rounded border border-slate-700 text-[11px] text-slate-400 font-mono">
                v4.2-gemini
              </span>
            </div>
            {document && (
              <p className="text-xs text-slate-400 truncate max-w-xs md:max-w-md mt-0.5" title={document.title}>
                <span className="font-semibold text-slate-300">{document.title}</span> • {document.totalPages} {document.totalPages === 1 ? 'pág' : 'páginas'}
                {totalExtracted > 0 && (
                  <span className="ml-1.5 text-emerald-400 font-medium">
                    ({totalExtracted}/{document.totalPages} extraídas)
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Gemini Connected Status Indicator */}
          <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-full border border-slate-700">
            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
            <span className="text-xs font-medium text-slate-300">Gemini 3.7 Flash</span>
          </div>

          {document && (
            <>
              {/* View Switcher: Editor vs Centralized Database */}
              <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                <button
                  id="nav-view-editor-btn"
                  onClick={() => onSwitchView('editor')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    currentView === 'editor'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Editor de Recortes</span>
                </button>

                <button
                  id="nav-view-database-btn"
                  onClick={() => onSwitchView('database')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    currentView === 'database'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Base de Datos MD ({totalExtracted})</span>
                </button>
              </div>

              {/* Extract Current Page */}
              {currentView === 'editor' && (
                <>
                  <button
                    id="extract-current-page-btn"
                    onClick={onExtractCurrentPage}
                    disabled={isProcessing}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-900/30 active:scale-95 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {isProcessing ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : isCurrentPageExtracted ? (
                      <RefreshCw className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isProcessing && processingProgress
                        ? `Procesando (${processingProgress.current}/${processingProgress.total})...`
                        : isCurrentPageExtracted
                        ? `Re-extraer Pág. ${document.currentPage}`
                        : `Extraer Pág. ${document.currentPage}`}
                    </span>
                  </button>

                  {document.totalPages > 1 && (
                    <button
                      id="extract-all-pages-btn"
                      onClick={onExtractAllPages}
                      disabled={isProcessing}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all shadow-xs disabled:opacity-50 cursor-pointer"
                      title="Procesar todas las páginas del PDF en lote con Gemini"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Extraer Todo</span>
                    </button>
                  )}
                </>
              )}

              {/* Upload New Document */}
              <button
                id="upload-new-doc-btn"
                onClick={onUploadNew}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium transition-colors"
                title="Cargar un nuevo PDF"
              >
                <UploadCloud className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Nuevo PDF</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
