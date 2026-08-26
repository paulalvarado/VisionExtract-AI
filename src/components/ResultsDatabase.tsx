import React, { useState } from 'react';
import { DocumentState, PageData } from '../types';
import { MarkdownViewer } from './MarkdownViewer';
import { 
  FileText, 
  Download, 
  Copy, 
  Check, 
  Layers, 
  Database, 
  Table, 
  BarChart2, 
  Image as ImageIcon, 
  Archive, 
  ArrowLeft,
  Code,
  Eye,
  RefreshCw
} from 'lucide-react';
import JSZip from 'jszip';

interface ResultsDatabaseProps {
  document: DocumentState;
  onBackToEditor: () => void;
  onExtractPageAgain: (pageNumber: number) => void;
  isProcessing: boolean;
}

export const ResultsDatabase: React.FC<ResultsDatabaseProps> = ({
  document,
  onBackToEditor,
  onExtractPageAgain,
  isProcessing,
}) => {
  const [selectedPageNum, setSelectedPageNum] = useState<number | 'all'>('all');
  const [activeTab, setActiveTab] = useState<'rendered' | 'raw' | 'inspection'>('rendered');
  const [copied, setCopied] = useState<boolean>(false);

  // Compute consolidated document markdown
  const consolidatedMarkdown = document.pages
    .map((p) => {
      if (p.markdownResult) {
        return `<!-- ================= PÁGINA ${p.pageNumber} ================= -->\n\n${p.markdownResult}`;
      }
      return `<!-- ================= PÁGINA ${p.pageNumber} ================= -->\n*(Página ${p.pageNumber} aún no procesada con Gemini)*`;
    })
    .join('\n\n---\n\n');

  const currentPageData = typeof selectedPageNum === 'number'
    ? document.pages.find((p) => p.pageNumber === selectedPageNum)
    : null;

  const currentMarkdown = typeof selectedPageNum === 'number'
    ? currentPageData?.markdownResult || `*(Página ${selectedPageNum} no procesada aún)*`
    : consolidatedMarkdown;

  // Stats calculation
  const totalCrops = document.pages.reduce((acc, p) => acc + p.crops.length, 0);
  const totalTables = document.pages.reduce((acc, p) => acc + p.crops.filter(c => c.type === 'table').length, 0);
  const totalCharts = document.pages.reduce((acc, p) => acc + p.crops.filter(c => c.type === 'chart').length, 0);
  const totalImages = document.pages.reduce((acc, p) => acc + p.crops.filter(c => c.type === 'image').length, 0);
  const processedPagesCount = document.pages.filter((p) => Boolean(p.markdownResult)).length;

  const copyMarkdown = () => {
    navigator.clipboard.writeText(currentMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadMarkdownFile = () => {
    const filename = `${document.title.toLowerCase().replace(/\s+/g, '_')}_extraido.md`;
    const blob = new Blob([currentMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadJsonDatabase = () => {
    const filename = `${document.title.toLowerCase().replace(/\s+/g, '_')}_db.json`;
    const dataToExport = {
      documentId: document.id,
      title: document.title,
      totalPages: document.totalPages,
      extractedAt: new Date().toISOString(),
      summaryStats: {
        totalCrops,
        totalTables,
        totalCharts,
        totalImages,
        processedPagesCount,
      },
      pages: document.pages.map((p) => ({
        pageNumber: p.pageNumber,
        cropsCount: p.crops.length,
        crops: p.crops.map((c) => ({
          fileName: c.fileName,
          type: c.type,
          label: c.label,
          box: c.box,
        })),
        markdown: p.markdownResult || '',
      })),
      consolidatedMarkdown,
    };

    const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadFullZipPackage = async () => {
    const zip = new JSZip();

    // 1. Add Markdown
    zip.file('documento_completo.md', consolidatedMarkdown);

    // 2. Add structured JSON database
    zip.file('base_de_datos.json', JSON.stringify({
      title: document.title,
      pages: document.pages.map(p => ({
        pageNumber: p.pageNumber,
        crops: p.crops.map(c => ({ fileName: c.fileName, type: c.type, label: c.label })),
        markdown: p.markdownResult,
      }))
    }, null, 2));

    // 3. Add images & crops folders
    const cropsFolder = zip.folder('recortes_extraidos');
    const redactedFolder = zip.folder('paginas_modificadas');
    const originalFolder = zip.folder('paginas_originales');

    for (const p of document.pages) {
      // Original
      if (p.dataUrl) {
        const base64Data = p.dataUrl.split(',')[1];
        originalFolder?.file(`pagina_${String(p.pageNumber).padStart(2, '0')}_original.png`, base64Data, { base64: true });
      }

      // Redacted
      if (p.redactedDataUrl) {
        const base64Data = p.redactedDataUrl.split(',')[1];
        redactedFolder?.file(`pagina_${String(p.pageNumber).padStart(2, '0')}_modificada_con_rotulos.png`, base64Data, { base64: true });
      }

      // Crops
      for (const crop of p.crops) {
        if (crop.dataUrl) {
          const base64Data = crop.dataUrl.split(',')[1];
          cropsFolder?.file(`p${p.pageNumber}_${crop.fileName}`, base64Data, { base64: true });
        }
      }
    }

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `${document.title.toLowerCase().replace(/\s+/g, '_')}_paquete_completo.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="results-database-view" className="flex flex-col h-full bg-slate-950 text-slate-200">
      {/* Top Header */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            id="back-to-editor-btn"
            onClick={onBackToEditor}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white font-semibold text-xs transition-colors cursor-pointer shadow-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Editor Visual</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-400" />
              <h2 className="text-base md:text-lg font-bold text-white tracking-tight">Base de Datos Centralizada del Documento</h2>
            </div>
            <p className="text-xs text-slate-400">
              {document.title} • {processedPagesCount} de {document.totalPages} páginas extraídas con Gemini
            </p>
          </div>
        </div>

        {/* Global Export Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="copy-markdown-btn"
            onClick={copyMarkdown}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs shadow-xs transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            <span>{copied ? '¡Copiado!' : 'Copiar Markdown'}</span>
          </button>

          <button
            id="download-md-btn"
            onClick={downloadMarkdownFile}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs shadow-xs transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>Descargar .MD</span>
          </button>

          <button
            id="download-json-btn"
            onClick={downloadJsonDatabase}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs shadow-xs transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>Descargar JSON</span>
          </button>

          <button
            id="download-zip-btn"
            onClick={downloadFullZipPackage}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shadow-lg shadow-indigo-900/30 transition-colors cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Descargar Paquete ZIP</span>
          </button>
        </div>
      </div>

      {/* Metrics Bar */}
      <div className="bg-slate-950 border-b border-slate-800/80 px-6 py-2.5 flex items-center justify-between text-xs flex-wrap gap-3 text-slate-300">
        <div className="flex items-center gap-6">
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="font-bold text-white text-sm">{document.totalPages}</span> Páginas
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="font-bold text-emerald-400 text-sm">{totalTables}</span> Tablas extraídas
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="font-bold text-blue-400 text-sm">{totalCharts}</span> Gráficos / Diagramas
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="font-bold text-purple-400 text-sm">{totalImages}</span> Imágenes / Figuras
          </span>
        </div>

        <div className="text-slate-400 font-mono text-[11px]">
          Motor: Gemini 3.7 Flash • Markdown GFM + Mermaid
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Navigation Sidebar: Pages Selector */}
        <div className="w-full md:w-64 bg-slate-900 border-r border-slate-800 flex flex-col overflow-y-auto">
          <div className="p-3 border-b border-slate-800">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Vistas del Documento</h4>
          </div>

          <div className="p-2 space-y-1">
            <button
              onClick={() => setSelectedPageNum('all')}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                selectedPageNum === 'all'
                  ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                <span>Documento Completo</span>
              </div>
              <span className="text-[10px] bg-slate-800 text-slate-300 border border-slate-700 px-1.5 py-0.5 rounded font-mono">
                {processedPagesCount}/{document.totalPages}
              </span>
            </button>

            <div className="pt-2 pb-1 px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Páginas Individuales</span>
            </div>

            {document.pages.map((p) => {
              const isExtracted = Boolean(p.markdownResult);
              return (
                <button
                  key={p.pageNumber}
                  onClick={() => setSelectedPageNum(p.pageNumber)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${
                    selectedPageNum === p.pageNumber
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 font-semibold'
                      : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${isExtracted ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    <span>Página {p.pageNumber}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {p.crops.length > 0 && (
                      <span className="text-[10px] bg-slate-800 text-slate-400 border border-slate-700 px-1.5 py-0.5 rounded font-mono">
                        {p.crops.length} rec.
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Content Panel */}
        <div className="flex-1 flex flex-col bg-slate-950 overflow-hidden">
          {/* Subheader with View Mode Tabs */}
          <div className="px-6 py-2.5 border-b border-slate-800 bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-1 bg-slate-800 p-0.5 rounded-lg text-xs border border-slate-700">
              <button
                onClick={() => setActiveTab('rendered')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${
                  activeTab === 'rendered' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista Renderizada (Mermaid + Tablas)</span>
              </button>

              <button
                onClick={() => setActiveTab('raw')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${
                  activeTab === 'raw' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                <span>Markdown Fuente (Raw)</span>
              </button>

              {typeof selectedPageNum === 'number' && (
                <button
                  onClick={() => setActiveTab('inspection')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition-all ${
                    activeTab === 'inspection' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Inspección de Recortes ({currentPageData?.crops.length || 0})</span>
                </button>
              )}
            </div>

            {typeof selectedPageNum === 'number' && (
              <button
                onClick={() => onExtractPageAgain(selectedPageNum)}
                disabled={isProcessing}
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin text-indigo-400' : 'text-indigo-400'}`} />
                <span>Re-extraer Página {selectedPageNum}</span>
              </button>
            )}
          </div>

          {/* Tab Panes */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8">
            {activeTab === 'rendered' && (
              <div className="max-w-4xl mx-auto bg-slate-900 rounded-2xl border border-slate-800 p-8 shadow-2xl text-slate-200">
                <MarkdownViewer content={currentMarkdown} />
              </div>
            )}

            {activeTab === 'raw' && (
              <div className="max-w-4xl mx-auto">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-bold text-slate-400 font-mono">DOCUMENTO_EXTRAIDO.MD</span>
                  <button
                    onClick={copyMarkdown}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado' : 'Copiar todo'}</span>
                  </button>
                </div>
                <pre className="p-6 bg-slate-900 border border-slate-800 text-indigo-200 rounded-xl font-mono text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed shadow-2xl">
                  {currentMarkdown}
                </pre>
              </div>
            )}

            {activeTab === 'inspection' && currentPageData && (
              <div className="max-w-5xl mx-auto space-y-6">
                {/* Visual Comparison: Redacted Image vs Crops */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Redacted Blanked Page */}
                  <div className="border border-slate-800 rounded-xl p-4 bg-slate-900">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">
                      Imagen Principal Modificada (Con Áreas en Blanco y Rótulos)
                    </h4>
                    <p className="text-xs text-slate-400 mb-3">
                      Esta es la imagen enviada a Gemini, donde las zonas recortadas se dejan en blanco con sus nombres de archivo correspondientes.
                    </p>
                    <div className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex justify-center">
                      <img
                        src={currentPageData.redactedDataUrl || currentPageData.dataUrl}
                        alt="Página modificada"
                        className="max-h-96 w-auto object-contain rounded-sm"
                      />
                    </div>
                  </div>

                  {/* Right: Extracted Crops Gallery */}
                  <div className="border border-slate-800 rounded-xl p-4 bg-slate-900">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-2">
                      Recortes Extraídos Enviados a la IA ({currentPageData.crops.length})
                    </h4>
                    <p className="text-xs text-slate-400 mb-3">
                      Imágenes individuales de tablas, gráficos y figuras adjuntadas en la consulta a Gemini.
                    </p>

                    <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                      {currentPageData.crops.length === 0 ? (
                        <p className="text-xs text-slate-500 italic">No hay recortes configurados para esta página.</p>
                      ) : (
                        currentPageData.crops.map((crop) => (
                          <div key={crop.id} className="bg-slate-800/80 border border-slate-700 rounded-lg p-3 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-mono text-xs font-bold text-indigo-300 bg-indigo-950/60 border border-indigo-500/30 px-2 py-0.5 rounded">
                                {crop.fileName}
                              </span>
                              <span className="text-[10px] uppercase font-bold text-slate-300 bg-slate-700 px-2 py-0.5 rounded">
                                {crop.type}
                              </span>
                            </div>
                            <p className="text-xs text-slate-200 font-medium mb-2">{crop.label}</p>
                            {crop.dataUrl ? (
                              <div className="bg-slate-950 rounded-md p-1 flex justify-center border border-slate-800">
                                <img src={crop.dataUrl} alt={crop.fileName} className="max-h-32 w-auto object-contain" />
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-400 bg-slate-900 p-2 rounded border border-slate-800">
                                Coordenadas: X={crop.box.x}%, Y={crop.box.y}%, W={crop.box.width}%, H={crop.box.height}%
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
