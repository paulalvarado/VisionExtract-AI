import { BoilerplateBand, BoilerplateBands, CropItem, PageData } from '../types';
import { loadImage } from './imageCropper';
import { yieldToMain } from './yieldToMain';

/**
 * Letterheads and footers are the same pixels on every page, so they can be
 * found by comparing the bands themselves instead of asking the model about
 * them. A varying page number inside the band breaks the match on purpose: a
 * band the reader actually needs is never removed.
 */

const HASH_W = 32;
const HASH_H = 8;
/** How much of the page each band covers, as a fraction of its height. */
const HEADER_SHARE = 0.1;
const FOOTER_SHARE = 0.1;
/** A band thinner than this has no content worth removing. */
const MIN_BAND_PX = 24;
/** Fraction of the fingerprint bits that may differ and still count as equal. */
const TOLERANCE = 0.12;
/** Fraction of the pages that must share a band for it to be boilerplate. */
const MIN_SHARE = 0.6;
/** A flat band is empty paper, not a letterhead: there is nothing to remove. */
const MIN_BITS = 3;

type Fingerprint = { bits: Uint8Array; set: number };

function bandPrint(img: HTMLImageElement, startRatio: number, heightRatio: number): Fingerprint | null {
  const bandPx = Math.round(heightRatio * img.naturalHeight);
  if (bandPx < MIN_BAND_PX || img.naturalWidth < HASH_W) return null;

  const canvas = document.createElement('canvas');
  canvas.width = HASH_W;
  canvas.height = HASH_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, HASH_W, HASH_H);
  ctx.drawImage(
    img,
    0,
    Math.round(startRatio * img.naturalHeight),
    img.naturalWidth,
    bandPx,
    0,
    0,
    HASH_W,
    HASH_H
  );

  const { data } = ctx.getImageData(0, 0, HASH_W, HASH_H);
  const gray = new Uint8Array(HASH_W * HASH_H);
  let sum = 0;
  for (let i = 0; i < gray.length; i++) {
    const value = Math.round(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
    gray[i] = value;
    sum += value;
  }

  const mean = sum / gray.length;
  const bits = new Uint8Array(gray.length);
  let set = 0;
  for (let i = 0; i < gray.length; i++) {
    if (gray[i] > mean) {
      bits[i] = 1;
      set++;
    }
  }

  return { bits, set };
}

function distance(a: Uint8Array, b: Uint8Array): number {
  let differing = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) differing++;
  return differing;
}

/** True when a majority of the pages agree on this band. */
function isRepeated(prints: (Fingerprint | null)[], total: number): boolean {
  const valid = prints.filter((print): print is Fingerprint => print !== null);
  if (valid.length < 2 || total < 2) return false;

  const needed = Math.max(2, Math.ceil(MIN_SHARE * total));
  const tolerance = Math.round(TOLERANCE * valid[0].bits.length);

  for (const reference of valid) {
    if (reference.set < MIN_BITS || reference.set > reference.bits.length - MIN_BITS) continue;
    let matches = 0;
    for (const candidate of valid) {
      if (distance(reference.bits, candidate.bits) <= tolerance) matches++;
    }
    if (matches >= needed) return true;
  }

  return false;
}

export async function detectBoilerplateBands(
  pages: PageData[],
  onProgress?: (done: number, total: number) => void
): Promise<BoilerplateBands | null> {
  if (pages.length < 2) return null;

  const header: BoilerplateBand = { top: 0, height: HEADER_SHARE * 100 };
  const footer: BoilerplateBand = { top: (1 - FOOTER_SHARE) * 100, height: FOOTER_SHARE * 100 };

  const headers: (Fingerprint | null)[] = [];
  const footers: (Fingerprint | null)[] = [];

  // One decode per page, and never all pages at once: a decoded sheet is heavy.
  for (const page of pages) {
    try {
      const img = await loadImage(page.dataUrl);
      headers.push(bandPrint(img, 0, HEADER_SHARE));
      footers.push(bandPrint(img, 1 - FOOTER_SHARE, FOOTER_SHARE));
    } catch (err) {
      console.error(`No se pudo comparar las bandas de la página ${page.pageNumber}:`, err);
      headers.push(null);
      footers.push(null);
    }
    onProgress?.(headers.length, pages.length);
    // Decodificar cada página cuesta: entre una y otra, el banco sigue respondiendo.
    await yieldToMain();
  }

  const headerRepeated = isRepeated(headers, pages.length);
  const footerRepeated = isRepeated(footers, pages.length);
  if (!headerRepeated && !footerRepeated) return null;

  return {
    header: headerRepeated ? header : undefined,
    footer: footerRepeated ? footer : undefined,
    comparedPages: pages.length,
    repeatedOn: Math.max(
      headerRepeated ? headers.filter(Boolean).length : 0,
      footerRepeated ? footers.filter(Boolean).length : 0
    ),
  };
}

/**
 * The bands to blank out of the page before the model ever sees it. With
 * `show`, the document keeps its letterhead and nothing is removed.
 */
export function blankBandsOf(bands?: BoilerplateBands | null, show = false): BoilerplateBand[] {
  if (!bands || show) return [];
  return [bands.header, bands.footer].filter((band): band is BoilerplateBand => Boolean(band));
}

export function hasBoilerplate(bands?: BoilerplateBands | null): boolean {
  return Boolean(bands && (bands.header || bands.footer));
}

/**
 * A region that lives inside a removed band is not a region any more, so the
 * detector is never allowed to propose the letterhead as a figure.
 */
export function dropBoilerplateCrops(
  crops: CropItem[],
  bands?: BoilerplateBands | null,
  show = false
): CropItem[] {
  const ranges = blankBandsOf(bands, show);
  if (ranges.length === 0) return crops;

  return crops.filter((crop) => {
    const top = crop.box.y;
    const bottom = crop.box.y + crop.box.height;
    return !ranges.some((band) => {
      const overlap = Math.min(bottom, band.top + band.height) - Math.max(top, band.top);
      return overlap > crop.box.height * 0.6;
    });
  });
}
