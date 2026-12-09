import { CropItem, PageData } from '../types';

/**
 * Ask the model for the visual regions of one page and hand back ready-to-use
 * crops. The bench's automatic pass, the on-demand button and the library's
 * "add documents" flow share this exact contract, so a document is recognised
 * the same way whichever door it comes in through.
 */
export async function requestPageRegions(source: PageData, signal?: AbortSignal): Promise<CropItem[]> {
  const response = await fetch('/api/auto-detect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64: source.dataUrl }),
    signal,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error || `El servidor respondió ${response.status}`);
  }

  const { suggestions } = (await response.json()) as { suggestions?: any[] };
  const stamp = Date.now();

  return (suggestions ?? []).map((s, i) => ({
    id: `auto_${stamp}_${i}`,
    pageNumber: source.pageNumber,
    fileName: `${String(i + 1).padStart(2, '0')}_recorte.png`,
    type: s.type || 'table',
    label: s.label || `Región ${i + 1}`,
    box: s.box,
    detectedAutomatically: true,
  }));
}
