import React, { useState } from 'react';
import { CropItem, VisualElementType } from '../types';
import { Table, BarChart2, Image as ImageIcon, Trash2, Edit3, Check, Plus, ExternalLink } from 'lucide-react';

interface CropsBottomListProps {
  crops: CropItem[];
  selectedCropId: string | null;
  hoveredCropId: string | null;
  onSelectCrop: (cropId: string | null) => void;
  onHoverCrop: (cropId: string | null) => void;
  onUpdateCrops: (crops: CropItem[]) => void;
  onDeleteCrop: (cropId: string) => void;
  onAddCrop: () => void;
  pageImageUrl: string;
}

export const CropsBottomList: React.FC<CropsBottomListProps> = ({
  crops,
  selectedCropId,
  hoveredCropId,
  onSelectCrop,
  onHoverCrop,
  onUpdateCrops,
  onDeleteCrop,
  onAddCrop,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState<string>('');

  const startEdit = (crop: CropItem) => {
    setEditingId(crop.id);
    setEditingLabel(crop.label);
  };

  const saveEdit = (cropId: string) => {
    if (editingLabel.trim()) {
      onUpdateCrops(
        crops.map((c) => (c.id === cropId ? { ...c, label: editingLabel.trim() } : c))
      );
    }
    setEditingId(null);
  };

  const changeType = (cropId: string, newType: VisualElementType) => {
    onUpdateCrops(
      crops.map((c) => (c.id === cropId ? { ...c, type: newType } : c))
    );
  };

  const getTypeIcon = (type: VisualElementType) => {
    switch (type) {
      case 'table':
        return <Table className="w-3.5 h-3.5 text-emerald-600" />;
      case 'chart':
        return <BarChart2 className="w-3.5 h-3.5 text-blue-600" />;
      case 'image':
        return <ImageIcon className="w-3.5 h-3.5 text-purple-600" />;
    }
  };

  const getTypeBadge = (type: VisualElementType) => {
    switch (type) {
      case 'table':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'chart':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'image':
        return 'bg-purple-50 text-purple-700 border-purple-200';
    }
  };

  return (
    <div id="crops-bottom-list-section" className="bg-slate-900 border-t border-slate-800 px-6 py-4 shadow-2xl z-20">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <h3 className="text-xs uppercase tracking-widest text-slate-400 font-bold flex items-center gap-2">
            <span>Cola de Recortes de Extracción</span>
            <span className="bg-slate-800 text-indigo-400 border border-slate-700 px-2.5 py-0.5 rounded-full font-mono text-[11px]">
              {crops.length} {crops.length === 1 ? 'elemento' : 'elementos'}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 hidden md:inline">
            (Pasa el cursor para resaltar la posición en la página)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="add-new-crop-bottom-btn"
            onClick={onAddCrop}
            className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-white bg-indigo-950/60 hover:bg-indigo-900/80 border border-indigo-500/40 px-3 py-1.5 rounded-lg transition-colors cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Añadir recorte</span>
          </button>
        </div>
      </div>

      {crops.length === 0 ? (
        <div className="py-6 text-center border-2 border-dashed border-slate-800 rounded-xl bg-slate-800/30">
          <p className="text-xs text-slate-400">
            No hay recortes en esta página. Pulsa <strong className="text-indigo-400">Auto-detectar áreas</strong> o pulsa <strong className="text-slate-200">Añadir Recorte</strong> para definir tablas, gráficos o figuras.
          </p>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          {crops.map((crop) => {
            const isHovered = hoveredCropId === crop.id;
            const isSelected = selectedCropId === crop.id;

            return (
              <div
                key={crop.id}
                id={`crop-card-${crop.id}`}
                onMouseEnter={() => onHoverCrop(crop.id)}
                onMouseLeave={() => onHoverCrop(null)}
                onClick={() => onSelectCrop(crop.id)}
                className={`flex-shrink-0 w-72 rounded-xl p-3 relative flex flex-col justify-between transition-all duration-200 cursor-pointer shadow-lg ${
                  isHovered || isSelected
                    ? 'bg-slate-800 border-2 border-indigo-500 ring-4 ring-indigo-500/15 translate-y-[-2px]'
                    : 'bg-slate-800 border border-slate-700 hover:border-indigo-500/50 hover:bg-slate-800/90'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  {/* File name badge & Type */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-300">
                      {crop.fileName}
                    </span>
                    <span className="text-[9px] bg-indigo-500/20 text-indigo-400 px-2 rounded-full py-0.5 border border-indigo-500/30 uppercase font-black tracking-wider">
                      {crop.type === 'table' ? 'Tabla MD' : crop.type === 'chart' ? 'Mermaid' : 'Figura'}
                    </span>
                  </div>

                  {/* Delete Action */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteCrop(crop.id);
                    }}
                    className="text-slate-500 hover:text-rose-400 p-1 rounded-md hover:bg-slate-700/80 transition-colors"
                    title="Eliminar recorte"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Editable Label */}
                <div className="mb-2.5">
                  {editingId === crop.id ? (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && saveEdit(crop.id)}
                        className="w-full text-xs px-2 py-1 bg-slate-900 border border-indigo-500 text-slate-100 rounded-md focus:outline-hidden font-medium"
                        autoFocus
                      />
                      <button
                        onClick={() => saveEdit(crop.id)}
                        className="p-1 text-emerald-400 hover:bg-slate-700 rounded-md"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between group">
                      <p className="text-xs text-slate-300 leading-tight truncate font-medium" title={crop.label}>
                        {crop.label}
                      </p>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          startEdit(crop);
                        }}
                        className="text-slate-500 opacity-0 group-hover:opacity-100 hover:text-slate-200 p-0.5 transition-opacity"
                        title="Renombrar etiqueta"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Type Selector Pill Buttons */}
                <div className="flex items-center gap-1.5 text-[10px] pt-2 border-t border-slate-700/60" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => changeType(crop.id, 'table')}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      crop.type === 'table' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                    }`}
                  >
                    Tabla
                  </button>
                  <button
                    onClick={() => changeType(crop.id, 'chart')}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      crop.type === 'chart' ? 'bg-blue-600 text-white font-bold' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                    }`}
                  >
                    Gráfico
                  </button>
                  <button
                    onClick={() => changeType(crop.id, 'image')}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      crop.type === 'image' ? 'bg-purple-600 text-white font-bold' : 'bg-slate-700/50 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
                    }`}
                  >
                    Imagen
                  </button>
                </div>
              </div>
            );
          })}

          {/* Add Manual Crop Card at End */}
          <div
            onClick={onAddCrop}
            className="flex-shrink-0 w-52 h-[118px] border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-xl flex items-center justify-center group cursor-pointer hover:bg-slate-800/40 transition-all text-slate-500 hover:text-slate-300"
          >
            <div className="flex flex-col items-center gap-1.5">
              <Plus className="w-5 h-5 text-slate-500 group-hover:text-indigo-400" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Añadir Recorte</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
