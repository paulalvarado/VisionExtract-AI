import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Eye,
  Maximize2,
  RefreshCw,
  ScanSearch,
  Scissors,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BoilerplateBand, BoilerplateBands, BoundingBox, CropItem, PageData } from '../types';
import { Notation } from './Notation';
import { kindOf } from '../regions';

interface StageProps {
  page: PageData;
  totalPages: number;
  hoveredCropId: string | null;
  selectedCropId: string | null;
  onSelectCrop: (cropId: string | null) => void;
  onHoverCrop: (cropId: string | null) => void;
  onUpdateCrops: (crops: CropItem[]) => void;
  onDeleteCrop: (cropId: string) => void;
  onNextPage: () => void;
  onPrevPage: () => void;
  onAutoDetect: () => void;
  isAutoDetecting: boolean;
  isProcessing: boolean;
  /** The repeated bands found on this document, if any were. */
  boilerplate: BoilerplateBands | null;
  /** False means the bands are being removed before the model reads the page. */
  showBoilerplate: boolean;
  onToggleBoilerplate: () => void;
}

type Handle = 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r';

const HANDLES: { id: Handle; style: React.CSSProperties; cursor: string }[] = [
  { id: 'tl', style: { top: -4, left: -4 }, cursor: 'nwse-resize' },
  { id: 'tr', style: { top: -4, right: -4 }, cursor: 'nesw-resize' },
  { id: 'bl', style: { bottom: -4, left: -4 }, cursor: 'nesw-resize' },
  { id: 'br', style: { bottom: -4, right: -4 }, cursor: 'nwse-resize' },
  { id: 't', style: { top: -4, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { id: 'b', style: { bottom: -4, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
  { id: 'l', style: { left: -4, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
  { id: 'r', style: { right: -4, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
];

const MIN_SIZE = 3;

/** The sheet is white in both themes, so what is drawn on it has a fixed ink. */
const SHEET_INK = '#3b4147';

const nudge = (box: BoundingBox, dx: number, dy: number): BoundingBox => ({
  ...box,
  x: Number(Math.max(0, Math.min(100 - box.width, box.x + dx)).toFixed(2)),
  y: Number(Math.max(0, Math.min(100 - box.height, box.y + dy)).toFixed(2)),
});

export const Stage: React.FC<StageProps> = ({
  page,
  totalPages,
  hoveredCropId,
  selectedCropId,
  onSelectCrop,
  onHoverCrop,
  onUpdateCrops,
  onDeleteCrop,
  onNextPage,
  onPrevPage,
  onAutoDetect,
  isAutoDetecting,
  isProcessing,
  boilerplate,
  showBoilerplate,
  onToggleBoilerplate,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [showRedacted, setShowRedacted] = useState(false);

  const [draft, setDraft] = useState<BoundingBox | null>(null);
  const gesture = useRef<
    | { kind: 'draw'; origin: { x: number; y: number } }
    | { kind: 'move'; cropId: string; origin: { x: number; y: number }; box: BoundingBox }
    | { kind: 'resize'; cropId: string; handle: Handle; origin: { x: number; y: number }; box: BoundingBox }
    | null
  >(null);

  /* ---- Fit the sheet to the bench, then let zoom scale it ---- */

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const pad = padRef.current;
    if (!el || !pad) return;

    const measure = () => {
      const cs = getComputedStyle(pad);
      const px = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      const py = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const cw = Math.max(80, el.clientWidth - px);
      const ch = Math.max(80, el.clientHeight - py);
      const aspect = page.height > 0 ? page.width / page.height : 0.7727;
      const h = Math.min(ch, cw / aspect);
      setFit({ w: Math.round(h * aspect), h: Math.round(h) });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page.width, page.height]);

  useEffect(() => {
    setZoom(1);
    setShowRedacted(false);
  }, [page.pageNumber]);

  /* ---- Coordinates in page percent ---- */

  const toPercent = useCallback((clientX: number, clientY: number) => {
    const el = sheetRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  }, []);

  const round2 = (n: number) => Number(n.toFixed(2));

  /* ---- Gestures. There is no drawing mode: the sheet is always live. ---- */

  /** Hold the pointer for the whole gesture, whatever it travels over. */
  const capture = (e: React.PointerEvent) => {
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Some pointer ids cannot be captured; the window listeners still cover it.
    }
  };

  const beginDraw = (e: React.PointerEvent) => {
    if (showRedacted || e.button !== 0) return;
    const p = toPercent(e.clientX, e.clientY);
    if (!p) return;
    e.preventDefault();
    capture(e);
    gesture.current = { kind: 'draw', origin: p };
    setDraft({ x: p.x, y: p.y, width: 0, height: 0 });
    onSelectCrop(null);
  };

  const beginMove = (e: React.PointerEvent, crop: CropItem) => {
    if (showRedacted || e.button !== 0) return;
    e.stopPropagation();
    const p = toPercent(e.clientX, e.clientY);
    if (!p) return;
    e.preventDefault();
    capture(e);
    onSelectCrop(crop.id);
    gesture.current = { kind: 'move', cropId: crop.id, origin: p, box: { ...crop.box } };
  };

  const beginResize = (e: React.PointerEvent, handle: Handle, crop: CropItem) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const p = toPercent(e.clientX, e.clientY);
    if (!p) return;
    e.preventDefault();
    capture(e);
    onSelectCrop(crop.id);
    gesture.current = { kind: 'resize', cropId: crop.id, handle, origin: p, box: { ...crop.box } };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const g = gesture.current;
      if (!g) return;
      const p = toPercent(e.clientX, e.clientY);
      if (!p) return;

      if (g.kind === 'draw') {
        setDraft({
          x: Math.min(g.origin.x, p.x),
          y: Math.min(g.origin.y, p.y),
          width: Math.abs(p.x - g.origin.x),
          height: Math.abs(p.y - g.origin.y),
        });
        return;
      }

      const dx = p.x - g.origin.x;
      const dy = p.y - g.origin.y;
      let { x, y, width, height } = g.box;

      if (g.kind === 'move') {
        x = Math.max(0, Math.min(100 - g.box.width, g.box.x + dx));
        y = Math.max(0, Math.min(100 - g.box.height, g.box.y + dy));
      } else {
        if (g.handle.includes('r')) width = Math.max(MIN_SIZE, Math.min(100 - x, g.box.width + dx));
        if (g.handle.includes('b')) height = Math.max(MIN_SIZE, Math.min(100 - y, g.box.height + dy));
        if (g.handle.includes('l')) {
          const nx = Math.min(g.box.x + g.box.width - MIN_SIZE, Math.max(0, g.box.x + dx));
          width = g.box.width + (g.box.x - nx);
          x = nx;
        }
        if (g.handle.includes('t')) {
          const ny = Math.min(g.box.y + g.box.height - MIN_SIZE, Math.max(0, g.box.y + dy));
          height = g.box.height + (g.box.y - ny);
          y = ny;
        }
      }

      onUpdateCrops(
        page.crops.map((c) =>
          c.id === g.cropId
            ? { ...c, box: { x: round2(x), y: round2(y), width: round2(width), height: round2(height) } }
            : c
        )
      );
    };

    const onUp = () => {
      const g = gesture.current;
      gesture.current = null;

      if (g?.kind === 'draw') {
        setDraft((d) => {
          if (d && d.width > 2 && d.height > 2) {
            const next = page.crops.length + 1;
            const crop: CropItem = {
              id: `crop_${Date.now()}`,
              pageNumber: page.pageNumber,
              fileName: `${String(next).padStart(2, '0')}_recorte.png`,
              type: 'table',
              label: `Recorte ${next}`,
              box: {
                x: round2(d.x),
                y: round2(d.y),
                width: round2(d.width),
                height: round2(d.height),
              },
            };
            onUpdateCrops([...page.crops, crop]);
            onSelectCrop(crop.id);
          }
          return null;
        });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [page.crops, page.pageNumber, toPercent, onUpdateCrops, onSelectCrop]);

  /* ---- Keyboard ---- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;

      if (e.defaultPrevented) return;
      if (e.key === 'ArrowLeft' && page.pageNumber > 1) onPrevPage();
      else if (e.key === 'ArrowRight' && page.pageNumber < totalPages) onNextPage();
      else if (e.key === 'Escape') onSelectCrop(null);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedCropId) {
        e.preventDefault();
        onDeleteCrop(selectedCropId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page.pageNumber, totalPages, selectedCropId, onPrevPage, onNextPage, onSelectCrop, onDeleteCrop]);

  /* ---- The masking shutter: dim everything but the region under the cursor ---- */

  const spotlitId = hoveredCropId ?? selectedCropId;
  const spotlit = spotlitId ? page.crops.find((c) => c.id === spotlitId) : null;
  const veil = spotlit
    ? [
        { top: 0, left: 0, right: 0, height: `${spotlit.box.y}%` },
        { top: `${spotlit.box.y + spotlit.box.height}%`, left: 0, right: 0, bottom: 0 },
        { top: `${spotlit.box.y}%`, left: 0, width: `${spotlit.box.x}%`, height: `${spotlit.box.height}%` },
        {
          top: `${spotlit.box.y}%`,
          left: `${spotlit.box.x + spotlit.box.width}%`,
          right: 0,
          height: `${spotlit.box.height}%`,
        },
      ]
    : [];

  const sheetW = fit.w * zoom;
  const sheetH = fit.h * zoom;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="stage relative flex-1 overflow-auto">
        <div
          ref={padRef}
          className="flex min-h-full min-w-full items-center justify-center px-5 pt-16 pb-36 md:px-12 md:pt-10 md:pb-24"
        >
          <div
            ref={sheetRef}
            className="sheet relative flex-shrink-0 select-none"
            style={{
              width: sheetW || undefined,
              height: sheetH || undefined,
              cursor: showRedacted ? 'default' : 'crosshair',
            }}
            onPointerDown={beginDraw}
          >
            {sheetW > 0 && (
              <img
                src={showRedacted && page.redactedDataUrl ? page.redactedDataUrl : page.dataUrl}
                alt={`Página ${page.pageNumber} de ${totalPages}`}
                className="pointer-events-none block h-full w-full object-contain"
                // La hoja es lo más grande de la pantalla (LCP): va primero, y sus
                // dimensiones reservan el sitio antes de que llegue.
                width={page.width || undefined}
                height={page.height || undefined}
                fetchPriority="high"
                draggable={false}
              />
            )}

            {/* Masking veil */}
            {veil.map((style, i) => (
              <div
                key={i}
                className="pointer-events-none absolute transition-opacity duration-150"
                style={{
                  ...style,
                  background: 'var(--stage-veil)',
                  // A hover is a deliberate look at one region, so it isolates hard.
                  // A standing selection only holds the page back, so it can still be read.
                  opacity: hoveredCropId ? 1 : 0.45,
                  zIndex: 15,
                }}
              />
            ))}

            {!showRedacted &&
              !showBoilerplate &&
              ([
                [boilerplate?.header, 'membrete'] as const,
                [boilerplate?.footer, 'pie'] as const,
              ] as [BoilerplateBand | undefined, string][]).map(
                ([band, name]) =>
                  band && (
                    <div
                      key={name}
                      className="pointer-events-none absolute right-0 left-0 flex items-center justify-center"
                      style={{
                        top: `${band.top}%`,
                        height: `${band.height}%`,
                        background: 'var(--stage-veil)',
                        borderTop: name === 'pie' ? '1px dashed var(--lamp-edge)' : undefined,
                        borderBottom: name === 'membrete' ? '1px dashed var(--lamp-edge)' : undefined,
                        zIndex: 14,
                      }}
                    >
                      <span
                        className="t-meta px-1.5 py-0.5"
                        style={{ background: 'var(--lamp)', color: 'var(--on-lamp)' }}
                      >
                        {name} retirado
                      </span>
                    </div>
                  )
              )}

            {!showRedacted && (
              <>
                {page.crops.map((crop) => {
                  const lit = spotlitId === crop.id;
                  const selected =
                    selectedCropId === crop.id && (!hoveredCropId || hoveredCropId === crop.id);
                  // Unlit chips sit inside their own shutter so they never land on
                  // page text. The lit one goes above the box, where it reads best
                  // and the veil has already suppressed what is behind it — except
                  // against the top edge, where there is no room above.
                  const chipInside = !lit || crop.box.y < 5;
                  const kind = kindOf(crop.type);

                  return (
                    <div
                      key={crop.id}
                      onPointerDown={(e) => beginMove(e, crop)}
                      onPointerEnter={() => onHoverCrop(crop.id)}
                      onPointerLeave={() => onHoverCrop(null)}
                      onFocus={() => onSelectCrop(crop.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectCrop(crop.id);
                          return;
                        }
                        const step = e.shiftKey ? 5 : 1;
                        const move: Record<string, [number, number]> = {
                          ArrowLeft: [-step, 0],
                          ArrowRight: [step, 0],
                          ArrowUp: [0, -step],
                          ArrowDown: [0, step],
                        };
                        const delta = move[e.key];
                        if (!delta) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onUpdateCrops(
                          page.crops.map((c) =>
                            c.id === crop.id ? { ...c, box: nudge(c.box, delta[0], delta[1]) } : c
                          )
                        );
                      }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${crop.fileName}, ${kind.label}: ${crop.label}. Flechas para mover, Supr para retirar.`}
                      className="shutter"
                      style={{
                        left: `${crop.box.x}%`,
                        top: `${crop.box.y}%`,
                        width: `${crop.box.width}%`,
                        height: `${crop.box.height}%`,
                        cursor: 'move',
                        zIndex: lit ? 20 : 10,
                        background: lit ? 'var(--lamp-wash)' : 'transparent',
                        outline: `1px solid ${lit ? 'var(--lamp-edge)' : 'transparent'}`,
                        transition: 'background-color 160ms var(--ease), outline-color 160ms var(--ease)',
                      }}
                    >
                      <Notation
                        type={crop.type}
                        arm={18}
                        weight={lit ? 3 : 2}
                        color={lit ? 'var(--lamp)' : SHEET_INK}
                      />

                      {/* The filename is the label, always. While one shutter is
                          open the others drop theirs, so labels never pile up. */}
                      {(lit || !spotlitId) && (
                        <span
                          className="t-meta absolute overflow-hidden text-ellipsis whitespace-nowrap"
                          style={{
                            ...(chipInside
                              ? { top: 1, maxWidth: 'calc(100% - 2px)' }
                              : { bottom: 'calc(100% + 2px)' }),
                            left: chipInside ? 1 : -1,
                            color: lit ? 'var(--on-lamp)' : '#ffffff',
                            background: lit ? 'var(--lamp)' : SHEET_INK,
                            padding: '1px 5px',
                            fontWeight: lit ? 600 : 400,
                          }}
                        >
                          {crop.fileName}
                        </span>
                      )}

                      {selected &&
                        HANDLES.map((h) => (
                          <span
                            key={h.id}
                            onPointerDown={(e) => beginResize(e, h.id, crop)}
                            className="handle"
                            style={{ ...h.style, width: 9, height: 9, cursor: h.cursor }}
                          />
                        ))}
                    </div>
                  );
                })}

                {draft && draft.width > 0 && (
                  <div
                    className="pointer-events-none absolute"
                    style={{
                      left: `${draft.x}%`,
                      top: `${draft.y}%`,
                      width: `${draft.width}%`,
                      height: `${draft.height}%`,
                      background: 'var(--lamp-wash)',
                      outline: '1px solid var(--lamp)',
                      zIndex: 25,
                    }}
                  >
                    <span
                      className="t-meta absolute whitespace-nowrap"
                      style={{
                        bottom: 'calc(100% + 3px)',
                        left: -1,
                        background: 'var(--lamp)',
                        color: 'var(--on-lamp)',
                        padding: '1px 5px',
                        fontWeight: 600,
                      }}
                    >
                      {String(page.crops.length + 1).padStart(2, '0')}_recorte.png
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Instruments, bottom left */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-3 md:p-4">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              className="btn"
              onClick={onAutoDetect}
              disabled={isAutoDetecting || isProcessing}
              title="Pedir a Gemini que proponga las regiones visuales de esta página"
            >
              {isAutoDetecting ? (
                <RefreshCw className="anim-spin h-3.5 w-3.5" />
              ) : (
                <ScanSearch className="h-3.5 w-3.5" />
              )}
              <span>{isAutoDetecting ? 'Detectando…' : 'Detectar regiones'}</span>
            </button>

            {boilerplate && (boilerplate.header || boilerplate.footer) && (
              <button
                className="btn"
                onClick={onToggleBoilerplate}
                aria-pressed={!showBoilerplate}
                title={
                  showBoilerplate
                    ? 'El membrete repetido se está enviando al modelo. Púlsalo para retirarlo de todas las páginas.'
                    : `Se retira de las ${boilerplate.comparedPages} páginas porque se repite en todas. Púlsalo para devolverlo.`
                }
                style={
                  !showBoilerplate
                    ? { borderColor: 'var(--lamp)', color: 'var(--lamp)', background: 'var(--lamp-wash)' }
                    : undefined
                }
              >
                <Scissors className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {showBoilerplate ? 'Membrete visible' : 'Membrete retirado'}
                </span>
                <span className="sm:hidden">Membrete</span>
              </button>
            )}

            {page.redactedDataUrl && (
              <button
                className="btn"
                onClick={() => setShowRedacted((v) => !v)}
                aria-pressed={showRedacted}
                title="Alternar entre la página original y la página ocluida que se envía al modelo"
                style={
                  showRedacted
                    ? { borderColor: 'var(--lamp)', color: 'var(--lamp)', background: 'var(--lamp-wash)' }
                    : undefined
                }
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{showRedacted ? 'Viendo la ocluida' : 'Ver la ocluida'}</span>
                <span className="sm:hidden">Ocluida</span>
              </button>
            )}

            <div className="flex items-center overflow-hidden rounded-[5px] border border-line bg-chassis-2">
              <button
                className="flex h-[1.75rem] w-7 items-center justify-center text-ink-3 transition-colors hover:bg-chassis-3 hover:text-ink"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                disabled={zoom <= 0.5}
                title="Alejar"
                aria-label="Alejar"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="t-meta w-11 border-x border-line py-1 text-center text-ink-2 tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                className="flex h-[1.75rem] w-7 items-center justify-center text-ink-3 transition-colors hover:bg-chassis-3 hover:text-ink"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.2).toFixed(2))))}
                disabled={zoom >= 4}
                title="Acercar"
                aria-label="Acercar"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <button
                className="flex h-[1.75rem] w-7 items-center justify-center border-l border-line text-ink-3 transition-colors hover:bg-chassis-3 hover:text-ink"
                onClick={() => setZoom(1)}
                disabled={zoom === 1}
                title="Ajustar a la mesa"
                aria-label="Ajustar a la mesa"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
