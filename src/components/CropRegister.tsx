import React, { useState } from 'react';
import { Check, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { CropItem, VisualElementType } from '../types';
import { NotationGlyph } from './Notation';
import { REGION_ORDER, kindOf } from '../regions';

interface CropRegisterProps {
  crops: CropItem[];
  retired: CropItem[];
  selectedCropId: string | null;
  hoveredCropId: string | null;
  onSelectCrop: (cropId: string | null) => void;
  onHoverCrop: (cropId: string | null) => void;
  onUpdateCrops: (crops: CropItem[]) => void;
  onDeleteCrop: (cropId: string) => void;
  onRestoreCrop: (crop: CropItem) => void;
  onAddCrop: () => void;
}

type Density = 'normal' | 'compact';

/**
 * The register of what will be cut out of this page. The filename leads every
 * row because the filename is the contract with the model.
 */
export const CropRegister: React.FC<CropRegisterProps> = ({
  crops,
  retired,
  selectedCropId,
  hoveredCropId,
  onSelectCrop,
  onHoverCrop,
  onUpdateCrops,
  onDeleteCrop,
  onRestoreCrop,
  onAddCrop,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [density, setDensity] = useState<Density>('normal');

  const compact = density === 'compact';

  const commitLabel = (cropId: string) => {
    const value = draftLabel.trim();
    if (value) onUpdateCrops(crops.map((c) => (c.id === cropId ? { ...c, label: value } : c)));
    setEditingId(null);
  };

  const setKind = (cropId: string, type: VisualElementType) => {
    onUpdateCrops(crops.map((c) => (c.id === cropId ? { ...c, type } : c)));
  };

  return (
    <section
      aria-label="Registro de recortes"
      className="flex max-h-[42vh] min-h-0 flex-col border-t border-line bg-chassis md:max-h-[36vh]"
    >
      <header className="flex h-9 flex-shrink-0 items-center gap-3 border-b border-line-faint px-3 md:px-4">
        <h2 className="t-label whitespace-nowrap text-ink-2">
          <span className="hidden sm:inline">Registro de recortes</span>
          <span className="sm:hidden">Recortes</span>
        </h2>
        <span className="t-meta text-ink-4 tabular-nums">
          {crops.length === 0 ? '—' : `${String(crops.length).padStart(2, '0')}`}
        </span>

        <span className="t-meta ml-2 hidden text-ink-4 lg:inline">
          el cursor o el foco sobre una fila la aísla en la página
        </span>

        <div className="ml-auto flex items-center gap-2">
          {crops.length > 2 && (
            <span className="hidden md:contents">
            <div className="seg" role="radiogroup" aria-label="Densidad del registro">
              <button
                role="radio"
                aria-checked={density === 'normal'}
                onClick={() => setDensity('normal')}
                className="!px-2"
              >
                Normal
              </button>
              <button
                role="radio"
                aria-checked={density === 'compact'}
                onClick={() => setDensity('compact')}
                className="!px-2"
              >
                Compacta
              </button>
            </div>
            </span>
          )}
          <button className="btn" onClick={onAddCrop} title="Añadir una región centrada en la página">
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Añadir región</span>
            <span className="sm:hidden">Añadir</span>
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {crops.length === 0 ? (
          <div className="flex flex-col items-start gap-1 px-3 py-5 md:px-4">
            <p className="text-ink-2">Esta página no tiene regiones marcadas.</p>
            <p className="t-meta text-ink-3">
              Arrastra directamente sobre la página para marcar una, o pulsa{' '}
              <span className="text-ink-2">Detectar regiones</span> para que Gemini las proponga. Si extraes
              sin regiones, la página se leerá entera como texto.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--line-faint)]">
            {crops.map((crop) => {
              // One shutter is open at a time, so one row is lit at a time:
              // a hover anywhere takes the light off the selection.
              const lit = hoveredCropId ? hoveredCropId === crop.id : selectedCropId === crop.id;
              const kind = kindOf(crop.type);
              const editing = editingId === crop.id;

              return (
                <li
                  key={crop.id}
                  onMouseEnter={() => onHoverCrop(crop.id)}
                  onMouseLeave={() => onHoverCrop(null)}
                  onClick={() => onSelectCrop(crop.id)}
                  className="group flex cursor-pointer items-center gap-2.5 px-3 transition-colors md:px-4"
                  style={{
                    height: compact ? '1.75rem' : '2.375rem',
                    background: lit ? 'var(--lamp-wash)' : undefined,
                    boxShadow: lit ? 'inset 2px 0 0 var(--lamp)' : undefined,
                  }}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectCrop(crop.id);
                    }}
                    onFocus={() => onHoverCrop(crop.id)}
                    onBlur={() => onHoverCrop(null)}
                    aria-pressed={selectedCropId === crop.id}
                    title={`Aislar ${crop.fileName} en la página`}
                    className="flex flex-shrink-0 items-center gap-2.5 text-left"
                  >
                    <NotationGlyph type={crop.type} size={compact ? 12 : 15} lit={lit} />
                    <span
                      className="t-meta w-[8.5rem] truncate"
                      style={{ color: lit ? 'var(--lamp)' : 'var(--ink)', fontWeight: lit ? 600 : 400 }}
                    >
                      {crop.fileName}
                    </span>
                  </button>

                  <div
                    className="seg seg-sm flex-shrink-0"
                    role="radiogroup"
                    aria-label={`Tipo de ${crop.fileName}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {REGION_ORDER.map((t) => {
                      const active = crop.type === t;
                      return (
                        <button
                          key={t}
                          onClick={() => setKind(crop.id, t)}
                          role="radio"
                          aria-checked={active}
                          title={`Marcar como ${kindOf(t).label.toLowerCase()} · se extrae como ${kindOf(t).becomes}`}
                          style={active ? { color: kindOf(t).colorVar } : undefined}
                        >
                          {kindOf(t).label}
                        </button>
                      );
                    })}
                  </div>

                  {!compact && (
                    <div className="min-w-0 flex-1" onClick={(e) => editing && e.stopPropagation()}>
                      {editing ? (
                        <div className="flex items-center gap-1">
                          <input
                            className="field"
                            value={draftLabel}
                            autoFocus
                            onChange={(e) => setDraftLabel(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                // Enter también confirma un carácter del IME (japonés,
                                // chino, coreano): mientras se compone, no se guarda.
                                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                                commitLabel(crop.id);
                              }
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            onBlur={() => commitLabel(crop.id)}
                            aria-label={`Etiqueta de ${crop.fileName}`}
                          />
                          <button
                            className="btn btn-sq btn-ghost"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => commitLabel(crop.id)}
                            aria-label="Guardar etiqueta"
                          >
                            <Check className="h-3.5 w-3.5" style={{ color: 'var(--ok)' }} />
                          </button>
                        </div>
                      ) : (
                        <button
                          className="flex w-full items-center gap-1.5 truncate text-left text-[0.8125rem] text-ink-2 transition-colors hover:text-ink"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(crop.id);
                            setDraftLabel(crop.label);
                          }}
                          title="Renombrar"
                        >
                          <span className="truncate">{crop.label}</span>
                          <Pencil className="h-3 w-3 flex-shrink-0 text-ink-4 opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      )}
                    </div>
                  )}

                  <span className="t-meta ml-auto hidden flex-shrink-0 text-ink-4 tabular-nums xl:inline">
                    {Math.round(crop.box.width)}×{Math.round(crop.box.height)}%
                  </span>

                  <button
                    className="btn btn-sq btn-ghost flex-shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCrop(crop.id);
                    }}
                    title={`Retirar ${crop.fileName} del registro`}
                    aria-label={`Retirar ${crop.fileName}`}
                    style={{ height: compact ? '1.375rem' : undefined, width: compact ? '1.375rem' : undefined }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-ink-4 transition-colors hover:text-[var(--bad)]" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {retired.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line-faint px-3 py-2 md:px-4">
            <span className="t-label">Retiradas</span>
            {retired.map((crop) => (
              <button
                key={crop.id}
                className="btn"
                style={{ height: '1.5rem' }}
                onClick={() => onRestoreCrop(crop)}
                title={`Devolver ${crop.label} al registro`}
              >
                <Undo2 className="h-3 w-3" />
                <NotationGlyph type={crop.type} size={11} />
                <span className="max-w-[9rem] truncate">{crop.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
