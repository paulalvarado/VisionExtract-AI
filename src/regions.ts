import { VisualElementType } from './types';

export interface RegionKind {
  /** What the operator calls it. */
  label: string;
  /** What it becomes in the extracted document. */
  becomes: string;
  /** CSS custom property carrying this kind's notation colour. */
  colorVar: string;
}

/**
 * Three kinds of shutter. They are told apart by their corner notation first;
 * colour is the second confirmation, never the only one.
 */
export const REGION_KINDS: Record<VisualElementType, RegionKind> = {
  table: { label: 'Tabla', becomes: 'Tabla GFM', colorVar: 'var(--mark-table)' },
  chart: { label: 'Gráfico', becomes: 'Mermaid', colorVar: 'var(--mark-chart)' },
  image: { label: 'Figura', becomes: 'Descripción', colorVar: 'var(--mark-figure)' },
};

export const REGION_ORDER: VisualElementType[] = ['table', 'chart', 'image'];

export function kindOf(type: VisualElementType): RegionKind {
  return REGION_KINDS[type] ?? REGION_KINDS.table;
}
