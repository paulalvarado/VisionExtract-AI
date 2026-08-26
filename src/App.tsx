import React, { useState, useEffect, useCallback } from 'react';
import { DocumentState, CropItem, PageData } from './types';
import { Navbar } from './components/Navbar';
import { DocumentUpload } from './components/DocumentUpload';
import { InteractiveCanvas } from './components/InteractiveCanvas';
import { CropsBottomList } from './components/CropsBottomList';
import { ResultsDatabase } from './components/ResultsDatabase';
import { processPageCrops } from './utils/imageCropper';
import { Sparkles, AlertCircle, CheckCircle, RefreshCw } from 'lucide-react';

export default function App() {
  const [document, setDocument] = useState<DocumentState | null>(null);
  const [currentView, setCurrentView] = useState<'editor' | 'database'>('editor');
  const [hoveredCropId, setHoveredCropId] = useState<string | null>(null);
  const [selectedCropId, setSelectedCropId] = useState<string | null>(null);

  const [isAutoDetecting, setIsAutoDetecting] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingProgress, setProcessingProgress] = useState<{ current: number; total: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Clear toast status message automatically
  useEffect(() => {
    if (statusMessage) {
      const timer = setTimeout(() => setStatusMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [statusMessage]);

  // Current active page data
  const currentPageData = document?.pages.find((p) => p.pageNumber === document.currentPage) || null;

  // Update crops for current active page
  const handleUpdateCrops = useCallback((updatedCrops: CropItem[]) => {
    if (!document) return;

    // Ensure filenames follow sequential format e.g. 01_recorte.png, 02_recorte.png
    const formattedCrops = updatedCrops.map((crop, index) => {
      const formattedNum = String(index + 1).padStart(2, '0');
      return {
        ...crop,
        fileName: `${formattedNum}_recorte.png`,
      };
    });

    setDocument((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.pageNumber === prev.currentPage
            ? {
                ...p,
                crops: formattedCrops,
                // Invalidate previously generated redacted preview so it refreshes with new crops
                redactedDataUrl: undefined,
              }
            : p
        ),
      };
    });
  }, [document]);

  // Delete a crop from the active page
  const handleDeleteCrop = (cropId: string) => {
    if (!currentPageData) return;
    const filtered = currentPageData.crops.filter((c) => c.id !== cropId);
    handleUpdateCrops(filtered);
    if (selectedCropId === cropId) setSelectedCropId(null);
    if (hoveredCropId === cropId) setHoveredCropId(null);
  };

  // Add a new default crop
  const handleAddCrop = () => {
    if (!currentPageData) return;
    const count = currentPageData.crops.length + 1;
    const formattedNum = String(count).padStart(2, '0');
    const newCrop: CropItem = {
      id: `crop_${Date.now()}`,
      pageNumber: currentPageData.pageNumber,
      fileName: `${formattedNum}_recorte.png`,
      type: 'table',
      label: `Recorte ${count}`,
      box: {
        x: 20,
        y: 20 + count * 5,
        width: 60,
        height: 25,
      },
    };
    handleUpdateCrops([...currentPageData.crops, newCrop]);
    setSelectedCropId(newCrop.id);
  };

  // Navigation handlers
  const handleNextPage = useCallback(() => {
    if (!document) return;
    if (document.currentPage < document.totalPages) {
      setDocument((prev) => (prev ? { ...prev, currentPage: prev.currentPage + 1 } : null));
      setSelectedCropId(null);
      setHoveredCropId(null);
    }
  }, [document]);

  const handlePrevPage = useCallback(() => {
    if (!document) return;
    if (document.currentPage > 1) {
      setDocument((prev) => (prev ? { ...prev, currentPage: prev.currentPage - 1 } : null));
      setSelectedCropId(null);
      setHoveredCropId(null);
    }
  }, [document]);

  // Auto-detect areas using Gemini AI endpoint
  const handleAutoDetect = async () => {
    if (!currentPageData) return;
    setIsAutoDetecting(true);
    setStatusMessage({ type: 'info', text: 'Analizando página con Gemini para auto-detectar tablas, gráficos y figuras...' });

    try {
      const response = await fetch('/api/auto-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: currentPageData.dataUrl,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Error ${response.status} en la detección`);
      }

      const { suggestions } = await response.json();

      if (suggestions && suggestions.length > 0) {
        // Format detected crops
        const newCrops: CropItem[] = suggestions.map((sug: any, idx: number) => {
          const count = idx + 1;
          const formattedNum = String(count).padStart(2, '0');
          return {
            id: `auto_${Date.now()}_${idx}`,
            pageNumber: currentPageData.pageNumber,
            fileName: `${formattedNum}_recorte.png`,
            type: sug.type || 'table',
            label: sug.label || `${(sug.type || 'elemento').toUpperCase()} ${count}`,
            box: sug.box,
            detectedAutomatically: true,
          };
        });

        handleUpdateCrops(newCrops);
        setStatusMessage({
          type: 'success',
          text: `¡Detección completada! Se identificaron ${newCrops.length} elementos visuales (tablas, gráficos, imágenes). Puedes ajustarlos o aprobarlos.`,
        });
      } else {
        setStatusMessage({
          type: 'info',
          text: 'No se detectaron tablas o gráficos prominentes en esta página. Puedes añadir recortes manualmente.',
        });
      }
    } catch (err: any) {
      console.error('Error auto-detecting areas:', err);
      setStatusMessage({
        type: 'error',
        text: `Error al auto-detectar: ${err.message}. Puedes continuar dibujando recortes manualmente.`,
      });
    } finally {
      setIsAutoDetecting(false);
    }
  };

  // Helper to extract a single page with Gemini
  const extractSinglePage = async (page: PageData): Promise<string> => {
    // 1. Generate high-res crops and redacted image with filename labels stamped
    const { updatedCrops, redactedDataUrl } = await processPageCrops(page);

    // 2. Prepare payload for Gemini API
    const response = await fetch('/api/extract-markdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pageNumber: page.pageNumber,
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
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Error ${response.status} en la extracción`);
    }

    const data = await response.json();
    return data.markdown || '';
  };

  // Extract current active page
  const handleExtractCurrentPage = async () => {
    if (!document || !currentPageData) return;
    setIsProcessing(true);
    setStatusMessage({
      type: 'info',
      text: `Extrayendo Página ${document.currentPage}: recortando elementos, generando imagen ocluida y consultando a Gemini 3.7 Flash...`,
    });

    try {
      // 1. Process crops & generate redacted blank image
      const { updatedCrops, redactedDataUrl } = await processPageCrops(currentPageData);

      // 2. Call Gemini
      const markdown = await extractSinglePage({
        ...currentPageData,
        crops: updatedCrops,
        redactedDataUrl,
      });

      // 3. Update document state with results
      setDocument((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          pages: prev.pages.map((p) =>
            p.pageNumber === prev.currentPage
              ? {
                  ...p,
                  crops: updatedCrops,
                  redactedDataUrl,
                  markdownResult: markdown,
                  extractedAt: new Date().toISOString(),
                }
              : p
          ),
        };
      });

      setStatusMessage({
        type: 'success',
        text: `¡Página ${document.currentPage} extraída con éxito! Tablas estructuradas y gráficos Mermaid generados.`,
      });

      // Switch to database view to show results
      setCurrentView('database');
    } catch (err: any) {
      console.error('Error extracting page:', err);
      setStatusMessage({
        type: 'error',
        text: `Error en la extracción: ${err.message}`,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Extract all pages in batch
  const handleExtractAllPages = async () => {
    if (!document) return;
    setIsProcessing(true);
    const total = document.pages.length;

    try {
      const updatedPages: PageData[] = [];

      for (let i = 0; i < total; i++) {
        const page = document.pages[i];
        setProcessingProgress({ current: i + 1, total });
        setStatusMessage({
          type: 'info',
          text: `Procesando Página ${page.pageNumber} de ${total} con Gemini...`,
        });

        const { updatedCrops, redactedDataUrl } = await processPageCrops(page);
        const markdown = await extractSinglePage({
          ...page,
          crops: updatedCrops,
          redactedDataUrl,
        });

        updatedPages.push({
          ...page,
          crops: updatedCrops,
          redactedDataUrl,
          markdownResult: markdown,
          extractedAt: new Date().toISOString(),
        });
      }

      setDocument((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          pages: updatedPages,
        };
      });

      setStatusMessage({
        type: 'success',
        text: `¡Documento completo (${total} páginas) extraído con éxito en la base de datos centralizada!`,
      });

      setCurrentView('database');
    } catch (err: any) {
      console.error('Batch extraction error:', err);
      setStatusMessage({
        type: 'error',
        text: `Error en extracción por lotes: ${err.message}`,
      });
    } finally {
      setIsProcessing(false);
      setProcessingProgress(null);
    }
  };

  // Pre-generate modified image preview
  const handleGeneratePreview = async () => {
    if (!currentPageData) return;
    try {
      const { updatedCrops, redactedDataUrl } = await processPageCrops(currentPageData);
      setDocument((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          pages: prev.pages.map((p) =>
            p.pageNumber === prev.currentPage
              ? {
                  ...p,
                  crops: updatedCrops,
                  redactedDataUrl,
                }
              : p
          ),
        };
      });
    } catch (err) {
      console.error('Error generating preview:', err);
    }
  };

  // Render Document Upload if no document is loaded
  if (!document) {
    return (
      <div className="h-screen flex flex-col font-sans antialiased text-slate-200 bg-slate-950">
        <Navbar
          document={null}
          currentView={currentView}
          onSwitchView={setCurrentView}
          onExtractCurrentPage={() => {}}
          onExtractAllPages={() => {}}
          onUploadNew={() => {}}
          isProcessing={false}
        />
        <div className="flex-1 overflow-auto">
          <DocumentUpload onDocumentLoaded={setDocument} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col font-sans antialiased text-slate-200 bg-slate-950 overflow-hidden">
      {/* Top Navbar */}
      <Navbar
        document={document}
        currentView={currentView}
        onSwitchView={setCurrentView}
        onExtractCurrentPage={handleExtractCurrentPage}
        onExtractAllPages={handleExtractAllPages}
        onUploadNew={() => setDocument(null)}
        isProcessing={isProcessing}
        processingProgress={processingProgress}
      />

      {/* Floating Status Notification */}
      {statusMessage && (
        <div className="fixed top-16 right-4 z-50 max-w-md animate-in fade-in slide-in-from-top-2 duration-200">
          <div
            className={`p-3.5 rounded-xl border shadow-2xl flex items-start gap-2.5 text-xs font-medium backdrop-blur-md ${
              statusMessage.type === 'success'
                ? 'bg-slate-900/95 border-emerald-500/50 text-emerald-300 shadow-emerald-950/20'
                : statusMessage.type === 'error'
                ? 'bg-slate-900/95 border-rose-500/50 text-rose-300 shadow-rose-950/20'
                : 'bg-slate-900/95 border-indigo-500/50 text-indigo-300 shadow-indigo-950/20'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            ) : (
              <Sparkles className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
            )}
            <p className="flex-1 leading-snug">{statusMessage.text}</p>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {currentView === 'editor' && currentPageData ? (
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Interactive Canvas Presentation with Discrete/Highlighted Crops */}
            <div className="flex-1 overflow-hidden relative">
              <InteractiveCanvas
                page={currentPageData}
                totalPages={document.totalPages}
                hoveredCropId={hoveredCropId}
                selectedCropId={selectedCropId}
                onSelectCrop={setSelectedCropId}
                onUpdateCrops={handleUpdateCrops}
                onNextPage={handleNextPage}
                onPrevPage={handlePrevPage}
                onAutoDetect={handleAutoDetect}
                isAutoDetecting={isAutoDetecting}
                onGeneratePreview={handleGeneratePreview}
              />
            </div>

            {/* Bottom List of Final Crops (with hover highlight link to canvas) */}
            <CropsBottomList
              crops={currentPageData.crops}
              selectedCropId={selectedCropId}
              hoveredCropId={hoveredCropId}
              onSelectCrop={setSelectedCropId}
              onHoverCrop={setHoveredCropId}
              onUpdateCrops={handleUpdateCrops}
              onDeleteCrop={handleDeleteCrop}
              onAddCrop={handleAddCrop}
              pageImageUrl={currentPageData.dataUrl}
            />
          </div>
        ) : (
          /* Centralized Document Database & Mermaid/Markdown Viewer */
          <ResultsDatabase
            document={document}
            onBackToEditor={() => setCurrentView('editor')}
            onExtractPageAgain={(pageNum) => {
              setDocument((prev) => (prev ? { ...prev, currentPage: pageNum } : null));
              setCurrentView('editor');
              setTimeout(() => handleExtractCurrentPage(), 100);
            }}
            isProcessing={isProcessing}
          />
        )}
      </main>
    </div>
  );
}
