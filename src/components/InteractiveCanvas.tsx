import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CropItem, PageData, VisualElementType } from '../types';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, Sparkles, Plus, Eye, Check, Trash2, Layers } from 'lucide-react';

interface InteractiveCanvasProps {
  page: PageData;
  totalPages: number;
  hoveredCropId: string | null;
  selectedCropId: string | null;
  onSelectCrop: (cropId: string | null) => void;
  onUpdateCrops: (crops: CropItem[]) => void;
  onNextPage: () => void;
  onPrevPage: () => void;
  onAutoDetect: () => void;
  isAutoDetecting: boolean;
  onGeneratePreview: () => void;
}

export const InteractiveCanvas: React.FC<InteractiveCanvasProps> = ({
  page,
  totalPages,
  hoveredCropId,
  selectedCropId,
  onSelectCrop,
  onUpdateCrops,
  onNextPage,
  onPrevPage,
  onAutoDetect,
  isAutoDetecting,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const [zoom, setZoom] = useState<number>(1);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [currentDrawBox, setCurrentDrawBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isResizing, setIsResizing] = useState<string | null>(null); // handle position: 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r'
  const [dragStartPos, setDragStartPos] = useState<{ x: number; y: number } | null>(null);
  const [dragOriginalBox, setDragOriginalBox] = useState<CropItem['box'] | null>(null);

  const [drawingModeActive, setDrawingModeActive] = useState<boolean>(false);
  const [showRedactedPreview, setShowRedactedPreview] = useState<boolean>(false);

  // Helper to get relative percentage coordinates (0-100) from mouse event
  const getCoordinates = useCallback((e: React.MouseEvent | MouseEvent) => {
    if (!imageRef.current) return null;
    const rect = imageRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;

    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

    return { x, y };
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowLeft' && page.pageNumber > 1) {
        onPrevPage();
      } else if (e.key === 'ArrowRight' && page.pageNumber < totalPages) {
        onNextPage();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [page.pageNumber, totalPages, onPrevPage, onNextPage]);

  // Handle Drawing New Crop
  const handleMouseDown = (e: React.MouseEvent) => {
    if (showRedactedPreview) return;
    const coords = getCoordinates(e);
    if (!coords) return;

    // If drawing mode active or clicked on canvas background (not on an existing crop handle)
    if (drawingModeActive || (e.target === imageRef.current || (e.target as HTMLElement).id === 'canvas-overlay')) {
      setIsDrawing(true);
      setDrawStart(coords);
      setCurrentDrawBox({ x: coords.x, y: coords.y, width: 0, height: 0 });
      onSelectCrop(null);
    }
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    const coords = getCoordinates(e);
    if (!coords) return;

    // 1. Handling Drawing
    if (isDrawing && drawStart) {
      const minX = Math.min(drawStart.x, coords.x);
      const minY = Math.min(drawStart.y, coords.y);
      const width = Math.abs(coords.x - drawStart.x);
      const height = Math.abs(coords.y - drawStart.y);

      setCurrentDrawBox({ x: minX, y: minY, width, height });
    }

    // 2. Handling Dragging existing crop
    if (isDragging && dragStartPos && dragOriginalBox && selectedCropId) {
      const deltaX = coords.x - dragStartPos.x;
      const deltaY = coords.y - dragStartPos.y;

      const newX = Math.max(0, Math.min(100 - dragOriginalBox.width, dragOriginalBox.x + deltaX));
      const newY = Math.max(0, Math.min(100 - dragOriginalBox.height, dragOriginalBox.y + deltaY));

      const updated = page.crops.map((c) =>
        c.id === selectedCropId
          ? {
              ...c,
              box: {
                ...c.box,
                x: Number(newX.toFixed(2)),
                y: Number(newY.toFixed(2)),
              },
            }
          : c
      );
      onUpdateCrops(updated);
    }

    // 3. Handling Resizing
    if (isResizing && dragStartPos && dragOriginalBox && selectedCropId) {
      const deltaX = coords.x - dragStartPos.x;
      const deltaY = coords.y - dragStartPos.y;

      let { x, y, width, height } = dragOriginalBox;

      if (isResizing.includes('r')) {
        width = Math.max(3, Math.min(100 - x, dragOriginalBox.width + deltaX));
      }
      if (isResizing.includes('l')) {
        const potentialX = dragOriginalBox.x + deltaX;
        const potentialW = dragOriginalBox.width - deltaX;
        if (potentialW >= 3 && potentialX >= 0) {
          x = potentialX;
          width = potentialW;
        }
      }
      if (isResizing.includes('b')) {
        height = Math.max(3, Math.min(100 - y, dragOriginalBox.height + deltaY));
      }
      if (isResizing.includes('t')) {
        const potentialY = dragOriginalBox.y + deltaY;
        const potentialH = dragOriginalBox.height - deltaY;
        if (potentialH >= 3 && potentialY >= 0) {
          y = potentialY;
          height = potentialH;
        }
      }

      const updated = page.crops.map((c) =>
        c.id === selectedCropId
          ? {
              ...c,
              box: {
                x: Number(x.toFixed(2)),
                y: Number(y.toFixed(2)),
                width: Number(width.toFixed(2)),
                height: Number(height.toFixed(2)),
              },
            }
          : c
      );
      onUpdateCrops(updated);
    }
  }, [
    isDrawing,
    drawStart,
    isDragging,
    dragStartPos,
    dragOriginalBox,
    selectedCropId,
    isResizing,
    page.crops,
    getCoordinates,
    onUpdateCrops,
  ]);

  const handleMouseUp = useCallback(() => {
    if (isDrawing && currentDrawBox && drawStart) {
      if (currentDrawBox.width > 2 && currentDrawBox.height > 2) {
        const count = page.crops.length + 1;
        const formattedNum = String(count).padStart(2, '0');
        const newFileName = `${formattedNum}_recorte.png`;

        const newCrop: CropItem = {
          id: `crop_${Date.now()}`,
          pageNumber: page.pageNumber,
          fileName: newFileName,
          type: 'table', // default
          label: `Recorte ${count}`,
          box: {
            x: Number(currentDrawBox.x.toFixed(2)),
            y: Number(currentDrawBox.y.toFixed(2)),
            width: Number(currentDrawBox.width.toFixed(2)),
            height: Number(currentDrawBox.height.toFixed(2)),
          },
        };

        onUpdateCrops([...page.crops, newCrop]);
        onSelectCrop(newCrop.id);
        setDrawingModeActive(false);
      }
    }

    setIsDrawing(false);
    setDrawStart(null);
    setCurrentDrawBox(null);
    setIsDragging(false);
    setIsResizing(null);
    setDragStartPos(null);
    setDragOriginalBox(null);
  }, [isDrawing, currentDrawBox, drawStart, page.crops, page.pageNumber, onUpdateCrops, onSelectCrop]);

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  const startDragCrop = (e: React.MouseEvent, crop: CropItem) => {
    e.stopPropagation();
    onSelectCrop(crop.id);
    const coords = getCoordinates(e);
    if (!coords) return;
    setIsDragging(true);
    setDragStartPos(coords);
    setDragOriginalBox({ ...crop.box });
  };

  const startResizeCrop = (e: React.MouseEvent, handle: string, crop: CropItem) => {
    e.stopPropagation();
    onSelectCrop(crop.id);
    const coords = getCoordinates(e);
    if (!coords) return;
    setIsResizing(handle);
    setDragStartPos(coords);
    setDragOriginalBox({ ...crop.box });
  };

  return (
    <div id="interactive-canvas-container" className="flex flex-col h-full bg-slate-950 select-none relative overflow-hidden">
      {/* Top Floating Control Bar */}
      <div className="flex items-center justify-between px-6 py-2.5 bg-slate-900 border-b border-slate-800 z-10 shadow-md text-slate-200">
        {/* Navigation Controls */}
        <div className="flex items-center gap-2">
          <button
            id="prev-page-btn"
            onClick={onPrevPage}
            disabled={page.pageNumber <= 1}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs"
            title="Página Anterior (Flecha Izquierda)"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Página Anterior</span>
          </button>

          <div className="flex items-center px-3 py-1 bg-slate-800/80 border border-slate-700 rounded-md text-xs font-bold text-slate-200 tracking-wide font-mono">
            <span>Pág {page.pageNumber} / {totalPages}</span>
          </div>

          <button
            id="next-page-btn"
            onClick={onNextPage}
            disabled={page.pageNumber >= totalPages}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs"
            title="Página Siguiente (Flecha Derecha)"
          >
            <span className="hidden sm:inline">Página Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Auto-detect button */}
          <button
            id="auto-detect-btn"
            onClick={onAutoDetect}
            disabled={isAutoDetecting}
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50 transition-all shadow-lg shadow-indigo-900/20 active:scale-95 cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAutoDetecting ? 'animate-spin' : ''}`} />
            <span>{isAutoDetecting ? 'Detectando Áreas...' : 'Auto-detectar áreas'}</span>
          </button>

          {/* Toggle Drawing Mode */}
          <button
            id="toggle-draw-mode-btn"
            onClick={() => setDrawingModeActive(!drawingModeActive)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all shadow-xs ${
              drawingModeActive
                ? 'bg-amber-500 text-white border-amber-600 ring-2 ring-amber-400/40'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
            }`}
            title="Haz clic y arrastra sobre la imagen para añadir un nuevo recorte"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{drawingModeActive ? 'Modo Dibujar: Activo' : 'Añadir Recorte'}</span>
          </button>

          {/* Toggle Blanked/Redacted Preview */}
          {page.redactedDataUrl && (
            <button
              id="toggle-redacted-view-btn"
              onClick={() => setShowRedactedPreview(!showRedactedPreview)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all shadow-xs ${
                showRedactedPreview
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{showRedactedPreview ? 'Ver Original' : 'Ver Imagen Modificada'}</span>
            </button>
          )}

          {/* Zoom controls */}
          <div className="hidden md:flex items-center border border-slate-700 rounded-lg overflow-hidden bg-slate-800 shadow-xs">
            <button
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
              title="Alejar"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-2 text-slate-300 border-x border-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors"
              title="Acercar"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoom(1)}
              className="p-1.5 text-slate-400 hover:bg-slate-700 hover:text-white transition-colors border-l border-slate-700"
              title="Restablecer zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas Scroll Area with Sleek Dark Canvas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto p-4 md:p-8 flex items-center justify-center relative bg-slate-950"
        style={{
          cursor: drawingModeActive ? 'crosshair' : 'default',
        }}
      >
        {/* Floating Side Navigation Round Buttons */}
        <div className="absolute top-1/2 left-4 -translate-y-1/2 z-20">
          <button
            onClick={onPrevPage}
            disabled={page.pageNumber <= 1}
            className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center hover:bg-indigo-600 hover:text-white text-slate-300 transition-all shadow-xl backdrop-blur disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
            title="Página Anterior"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        </div>

        <div className="absolute top-1/2 right-4 -translate-y-1/2 z-20">
          <button
            onClick={onNextPage}
            disabled={page.pageNumber >= totalPages}
            className="w-12 h-12 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center hover:bg-indigo-600 hover:text-white text-slate-300 transition-all shadow-xl backdrop-blur disabled:opacity-20 disabled:cursor-not-allowed cursor-pointer"
            title="Página Siguiente"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>

        {/* Floating Bottom Page Indicator */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-800/90 backdrop-blur px-4 py-1.5 rounded-full border border-slate-700 text-xs font-semibold text-slate-300 shadow-xl z-20 font-mono">
          Página {page.pageNumber} de {totalPages}
        </div>

        {/* Crisp Document Container */}
        <div
          className="relative shadow-2xl rounded-sm transition-transform duration-100 ease-out bg-white ring-1 ring-slate-800/80"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          onMouseDown={handleMouseDown}
        >
          {/* Main Page Image (Original or Redacted Preview) */}
          <img
            ref={imageRef}
            src={showRedactedPreview && page.redactedDataUrl ? page.redactedDataUrl : page.dataUrl}
            alt={`Página ${page.pageNumber}`}
            className="block max-h-[70vh] w-auto max-w-full object-contain pointer-events-none rounded-xs select-none"
            draggable={false}
          />

          {/* Overlay for drawing & crop display */}
          <div
            id="canvas-overlay"
            className="absolute inset-0 z-10"
          >
            {/* Draw in progress */}
            {isDrawing && currentDrawBox && (
              <div
                className="absolute border-2 border-indigo-500 bg-indigo-500/20 ring-4 ring-indigo-500/10 rounded-xs pointer-events-none"
                style={{
                  left: `${currentDrawBox.x}%`,
                  top: `${currentDrawBox.y}%`,
                  width: `${currentDrawBox.width}%`,
                  height: `${currentDrawBox.height}%`,
                }}
              >
                <span className="absolute -top-3 left-2 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-md">
                  Nuevo Recorte
                </span>
              </div>
            )}

            {/* Existing Final & Suggested Crops */}
            {!showRedactedPreview &&
              page.crops.map((crop) => {
                const isHovered = hoveredCropId === crop.id;
                const isSelected = selectedCropId === crop.id;

                // Discrete sleek styling by default vs. highlighted state when hovered from bottom list
                const borderClasses = isHovered || isSelected
                  ? 'border-2 border-indigo-500 bg-indigo-500/20 ring-4 ring-indigo-500/20 shadow-2xl z-20'
                  : 'border-2 border-dashed border-indigo-500/40 bg-transparent hover:bg-indigo-500/10 transition-colors';

                return (
                  <div
                    key={crop.id}
                    id={`crop-box-${crop.id}`}
                    onMouseDown={(e) => startDragCrop(e, crop)}
                    className={`absolute rounded-sm cursor-move transition-all duration-150 ${borderClasses}`}
                    style={{
                      left: `${crop.box.x}%`,
                      top: `${crop.box.y}%`,
                      width: `${crop.box.width}%`,
                      height: `${crop.box.height}%`,
                    }}
                  >
                    {/* Discrete/Highlighted Label Tag */}
                    <div
                      className={`absolute -top-3 left-2 flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded text-white shadow-md transition-transform ${
                        isHovered || isSelected
                          ? 'bg-indigo-600 ring-2 ring-indigo-400 scale-105 z-30'
                          : 'bg-slate-800/90 text-slate-300 border border-slate-700 opacity-90'
                      }`}
                    >
                      <span>{crop.fileName}</span>
                      <span className="text-[9px] text-indigo-200 uppercase font-mono">({crop.type})</span>
                    </div>

                    {/* Resize Handles (Shown when selected or hovered) */}
                    {(isSelected || isHovered) && (
                      <>
                        {/* 4 Corner handles */}
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'tl', crop)}
                          className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-indigo-600 border-2 border-white rounded-full cursor-nwse-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'tr', crop)}
                          className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-indigo-600 border-2 border-white rounded-full cursor-nesw-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'bl', crop)}
                          className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-indigo-600 border-2 border-white rounded-full cursor-nesw-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'br', crop)}
                          className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-indigo-600 border-2 border-white rounded-full cursor-nwse-resize z-20 shadow-xs"
                        />
                        {/* 4 Edge handles */}
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 't', crop)}
                          className="absolute -top-1 left-1/2 -translate-x-1/2 w-4 h-2 bg-indigo-600 border border-white rounded-xs cursor-ns-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'b', crop)}
                          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-2 bg-indigo-600 border border-white rounded-xs cursor-ns-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'l', crop)}
                          className="absolute top-1/2 -translate-y-1/2 -left-1 w-2 h-4 bg-indigo-600 border border-white rounded-xs cursor-ew-resize z-20 shadow-xs"
                        />
                        <div
                          onMouseDown={(e) => startResizeCrop(e, 'r', crop)}
                          className="absolute top-1/2 -translate-y-1/2 -right-1 w-2 h-4 bg-indigo-600 border border-white rounded-xs cursor-ew-resize z-20 shadow-xs"
                        />
                      </>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
