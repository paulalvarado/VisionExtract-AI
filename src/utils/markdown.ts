import { MarkdownAsset, PageData } from '../types';

/* ---------- Assets: the filename is the bridge back to the pixels ---------- */

/** Lowercase, no directories, no query string, no extension. */
function bareName(reference: string): string {
  const base = reference.split(/[\\/]/).pop() ?? reference;
  return base.split(/[?#]/)[0].trim().toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '');
}

function normText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export interface PageAssets {
  byName: Record<string, MarkdownAsset>;
  byLabel: Record<string, MarkdownAsset>;
}

/** Everything the model may reference from the Markdown of one page. */
export function assetsOfPage(page: PageData): PageAssets {
  const byName: Record<string, MarkdownAsset> = {};
  const byLabel: Record<string, MarkdownAsset> = {};

  for (const crop of page.crops) {
    const asset: MarkdownAsset = {
      fileName: crop.fileName,
      dataUrl: crop.dataUrl,
      label: crop.label,
      type: crop.type,
      pageNumber: page.pageNumber,
    };
    byName[bareName(crop.fileName)] = asset;
    const label = normText(crop.label);
    if (label) byLabel[label] = asset;
  }

  return { byName, byLabel };
}

/**
 * The model writes the reference in the `src`, in the `alt`, or in both, so
 * both are tried: first as a filename, then as a label.
 */
export function resolveAsset(
  assets: PageAssets | undefined,
  ...references: (string | undefined)[]
): MarkdownAsset | null {
  if (!assets) return null;

  for (const reference of references) {
    if (!reference) continue;
    const found = assets.byName[bareName(reference)];
    if (found) return found;
  }

  for (const reference of references) {
    if (!reference) continue;
    const found = assets.byLabel[normText(reference)];
    if (found) return found;
  }

  return null;
}

/** True when a caption is just the filename echoed back, which is no caption. */
export function looksLikeFileName(text: string): boolean {
  const value = text.trim();
  if (!value) return false;
  if (/\.(png|jpe?g|gif|webp|svg|avif)$/i.test(value)) return true;
  return /^\d{1,3}_recorte$/i.test(value);
}

/* ---------- Indexes: what a reader actually needs ---------- */

export type IndexMode = 'text' | 'render';

const LIST_LINE = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;

/**
 * A leader is the dotted or blank run that pushes a page number to the right.
 * Requiring two dots, three dashes or three spaces keeps ordinary list items
 * that happen to end in a number out of this.
 */
const LEADER = /^(.*?)(?:[.\u00b7\u2022\u2026\u22ef\u2025_]{2,}|-{3,}|\s{3,})\s*(\d{1,4})$/;

function indexLine(line: string, mode: IndexMode): string | null {
  const list = LIST_LINE.exec(line);
  if (!list) return null;

  const [, indent, marker, rawBody] = list;
  const leader = LEADER.exec(rawBody.trim());
  if (!leader) return null;

  const title = leader[1].replace(/[\s.\u00b7\u2022\u2026\u22ef\u2025_\u2013\u2014-]+$/, '').trim();
  const page = leader[2];
  if (!title) return null;

  // In 'render' the number becomes a link the viewer can lift out and align;
  // in 'text' it is plain, because that string is what gets exported.
  const tail = mode === 'render' ? ` [${page}](#page-${page})` : ` \u2014 ${page}`;
  return `${indent}${marker} ${title}${tail}`;
}

/**
 * Rewrites index blocks so the page number becomes a field of its own instead
 * of a literal run of dots. A block only counts as an index when at least two
 * of its lines carry a leader, so ordinary lists are never touched. Entries the
 * model wrapped over two lines are rejoined, because an index entry is one line.
 */
export function cleanIndexes(markdown: string, mode: IndexMode = 'text'): string {
  const lines = markdown.split('\n');
  const out: string[] = [];

  /** One index entry: the joined line, plus what it was before joining. */
  type Entry = { merged: string; raw: string[] };
  let block: Entry[] = [];
  let blanks: string[] = [];

  const flushBlock = () => {
    if (block.length > 0) {
      const rewritten = block.map((entry) => indexLine(entry.merged, mode));
      if (rewritten.filter(Boolean).length >= 2) {
        block.forEach((entry, k) => out.push(rewritten[k] ?? entry.merged));
      } else {
        block.forEach((entry) => out.push(...entry.raw));
      }
      block = [];
    }
    if (blanks.length > 0) {
      out.push(...blanks);
      blanks = [];
    }
  };

  for (const line of lines) {
    if (line.trim() === '') {
      // A blank line does not close a block: loose lists put one between items.
      blanks.push(line);
      continue;
    }

    if (LIST_LINE.test(line)) {
      block.push({ merged: line, raw: [line] });
      continue;
    }

    // A wrapped entry: the leader fell on the continuation line. Only a leader
    // line is absorbed, so an ordinary paragraph always ends the block.
    if (block.length > 0 && LEADER.test(line.trim())) {
      const entry = block[block.length - 1];
      entry.merged = `${entry.merged.trimEnd()} ${line.trim()}`;
      entry.raw.push(line);
      continue;
    }

    flushBlock();
    out.push(line);
  }
  flushBlock();

  return out.join('\n');
}
