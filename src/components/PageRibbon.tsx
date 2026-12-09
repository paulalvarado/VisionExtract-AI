import React, { useEffect, useRef } from 'react';
import { PageData } from '../types';

interface PageRibbonProps {
  pages: PageData[];
  /** Pass a number outside 1..totalPages to select none of them. */
  currentPage: number;
  onSelectPage: (pageNumber: number) => void;
  /** Optional entry pinned above the sheets, e.g. "the whole document". */
  leading?: React.ReactNode;
}

/**
 * The strip of sheets waiting beside the bench. One row per page, the page
 * itself as the label, extraction state as a mark rather than a colour wash.
 */
export const PageRibbon: React.FC<PageRibbonProps> = ({ pages, currentPage, onSelectPage, leading }) => {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [currentPage]);

  return (
    <nav
      aria-label="Páginas del documento"
      className="flex flex-row gap-1.5 overflow-x-auto overflow-y-hidden border-b border-line bg-chassis px-2 py-2 md:w-[5.75rem] md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-r md:border-b-0 md:px-2 md:py-2.5"
    >
      <div className="t-label hidden px-0.5 pb-1 md:block">Pliego</div>
      {leading}

      {pages.map((page) => {
        const isCurrent = page.pageNumber === currentPage;
        const isExtracted = Boolean(page.markdownResult);
        const ratio = page.height > 0 ? page.width / page.height : 0.77;

        return (
          <button
            key={page.pageNumber}
            ref={isCurrent ? activeRef : undefined}
            onClick={() => onSelectPage(page.pageNumber)}
            aria-current={isCurrent ? 'page' : undefined}
            title={`Página ${page.pageNumber}${isExtracted ? ' · extraída' : ''}${
              page.crops.length ? ` · ${page.crops.length} recortes` : ''
            }`}
            className="group relative flex-shrink-0 rounded-[3px] transition-colors"
            style={{ width: '3.25rem' }}
          >
            <span
              className="relative block w-full overflow-hidden bg-sheet transition-all"
              style={{
                aspectRatio: String(ratio),
                boxShadow: isCurrent
                  ? '0 0 0 2px var(--lamp)'
                  : '0 0 0 1px var(--line-strong)',
                opacity: isCurrent ? 1 : 0.85,
              }}
            >
              <img
                src={page.dataUrl}
                alt=""
                className="h-full w-full object-cover object-top"
                width={page.width || undefined}
                height={page.height || undefined}
                loading="lazy"
                decoding="async"
                draggable={false}
              />
              {!isCurrent && (
                <span className="absolute inset-0 bg-stage/15 transition-opacity group-hover:opacity-0" />
              )}
            </span>

            <span className="mt-1 flex items-center justify-center gap-1">
              <span
                className="t-meta tabular-nums"
                style={{ color: isCurrent ? 'var(--ink)' : 'var(--ink-3)' }}
              >
                {String(page.pageNumber).padStart(2, '0')}
              </span>
              <span
                aria-hidden="true"
                className="inline-block"
                style={{
                  width: 5,
                  height: 5,
                  background: isExtracted ? 'var(--ok)' : 'transparent',
                  boxShadow: isExtracted ? 'none' : 'inset 0 0 0 1px var(--ink-4)',
                }}
              />
              {page.crops.length > 0 && (
                <span className="t-meta tabular-nums text-ink-4">{page.crops.length}</span>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
