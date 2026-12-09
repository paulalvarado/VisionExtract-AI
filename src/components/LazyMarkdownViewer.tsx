import React, { Suspense, lazy } from 'react';
import type { MarkdownViewer as Viewer } from './MarkdownViewer';

/**
 * El lector de Markdown (react-markdown, remark-gfm y, a través de él, el
 * renderizador de diagramas) se descarga al mostrar el primer documento
 * extraído, no en la carga inicial del banco.
 */
const MarkdownViewer = lazy(() =>
  import('./MarkdownViewer').then((m) => ({ default: m.MarkdownViewer }))
);

export const LazyMarkdownViewer: React.FC<React.ComponentProps<typeof Viewer>> = (props) => (
  <Suspense fallback={<p className="t-meta anim-pulse text-ink-4">Preparando la lectura…</p>}>
    <MarkdownViewer {...props} />
  </Suspense>
);
