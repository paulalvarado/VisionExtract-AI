import { BoilerplateBand, CropItem, PageData } from '../types';

/**
 * Loads an image from a data URL or source string into an HTMLImageElement
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Cuts out a specific rectangular region from the main page image at full resolution
 */
export async function generateCropImage(
  sourceImage: HTMLImageElement | string,
  crop: CropItem
): Promise<string> {
  const img = typeof sourceImage === 'string' ? await loadImage(sourceImage) : sourceImage;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  // Calculate pixel coordinates from percentage bounding box
  const pixelX = Math.round((crop.box.x / 100) * img.naturalWidth);
  const pixelY = Math.round((crop.box.y / 100) * img.naturalHeight);
  const pixelWidth = Math.max(10, Math.round((crop.box.width / 100) * img.naturalWidth));
  const pixelHeight = Math.max(10, Math.round((crop.box.height / 100) * img.naturalHeight));

  canvas.width = pixelWidth;
  canvas.height = pixelHeight;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  ctx.drawImage(
    img,
    pixelX,
    pixelY,
    pixelWidth,
    pixelHeight,
    0,
    0,
    pixelWidth,
    pixelHeight
  );

  return canvas.toDataURL('image/png', 0.95);
}

/**
 * Generates the modified main page image where:
 * 1. Repeated header/footer bands are wiped to plain white, so the model never
 *    reads a letterhead it would otherwise repeat on every page.
 * 2. Cropped regions are blanked out (filled with clean white).
 * 3. A clean placeholder box with the filename (e.g., '01_recorte.png') and type is stamped inside.
 */
export async function generateRedactedPageImage(
  sourceImage: HTMLImageElement | string,
  crops: CropItem[],
  blankBands: BoilerplateBand[] = []
): Promise<string> {
  const img = typeof sourceImage === 'string' ? await loadImage(sourceImage) : sourceImage;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;

  // 1. Draw full original image
  ctx.drawImage(img, 0, 0);

  // 2. Wipe the bands that repeat page after page
  ctx.fillStyle = '#FFFFFF';
  for (const band of blankBands) {
    const by = Math.round((band.top / 100) * canvas.height);
    const bh = Math.round((band.height / 100) * canvas.height);
    ctx.fillRect(0, by, canvas.width, bh);
  }

  // 3. For each crop, blank out the area and stamp the filename tag
  for (const crop of crops) {
    const px = Math.round((crop.box.x / 100) * canvas.width);
    const py = Math.round((crop.box.y / 100) * canvas.height);
    const pw = Math.round((crop.box.width / 100) * canvas.width);
    const ph = Math.round((crop.box.height / 100) * canvas.height);

    // Fill blank space with white background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px, py, pw, ph);

    // Subtle dashed border around the cutout
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2, Math.round(canvas.width / 800));
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.setLineDash([]);

    // Fill inner soft background
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px + 4, py + 4, pw - 8, ph - 8);

    // Center stamp text with filename e.g. "01_recorte.png"
    const fontSize = Math.max(14, Math.min(32, Math.round(ph / 8), Math.round(pw / 12)));
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Type indicator tag badge
    const typeLabel = crop.type === 'table' ? 'TABLA' : crop.type === 'chart' ? 'GRÁFICO' : 'IMAGEN';
    
    // Draw badge background
    const labelText = `[ ${crop.fileName} ]`;
    const subText = `${typeLabel}: ${crop.label.slice(0, 30)}`;

    const centerX = px + pw / 2;
    const centerY = py + ph / 2;

    ctx.fillStyle = '#0f172a';
    ctx.fillText(labelText, centerX, centerY - (ph > 60 ? fontSize * 0.7 : 0));

    if (ph > 70) {
      ctx.font = `500 ${Math.max(11, Math.round(fontSize * 0.75))}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = '#64748b';
      ctx.fillText(subText, centerX, centerY + fontSize * 0.8);
    }
  }

  return canvas.toDataURL('image/png', 0.95);
}

/**
 * Helper to process all crops for a given page and return updated page data
 */
export async function processPageCrops(
  page: PageData,
  options: { blankBands?: BoilerplateBand[] } = {}
): Promise<{
  updatedCrops: CropItem[];
  redactedDataUrl: string;
}> {
  const img = await loadImage(page.dataUrl);
  const updatedCrops: CropItem[] = [];

  for (const crop of page.crops) {
    const cropDataUrl = await generateCropImage(img, crop);
    updatedCrops.push({
      ...crop,
      dataUrl: cropDataUrl,
    });
  }

  const redactedDataUrl = await generateRedactedPageImage(img, updatedCrops, options.blankBands ?? []);

  return {
    updatedCrops,
    redactedDataUrl,
  };
}
