import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Rutas de la aplicación. La URL dice qué se está mirando (un libro, un
 * documento, una de sus vistas, una página), de modo que Atrás y Adelante,
 * recargar y compartir un enlace llevan al mismo sitio. El trabajo en curso no
 * vive en la URL sino en las sesiones: cambiar de ruta nunca lo descarta.
 *
 *   /                                  Inicio
 *   /biblioteca                        la biblioteca (abre el primer libro)
 *   /biblioteca/:libro                 los documentos de un libro
 *   /biblioteca/:libro/consultar       la consulta sobre ese libro
 *   /documento/:id?pagina=6            el banco del documento
 *   /documento/:id/lectura             lo extraído, renderizado
 *   /documento/:id/fuente              lo extraído, en Markdown
 *   /documento/:id/exportar            copiar, .md, .json y el paquete
 */

export type LibraryTab = 'documents' | 'chat';
export type DocumentPane = 'bench' | 'rendered' | 'source';
export type DocumentRouteView = DocumentPane | 'export';

export type Route =
  | { name: 'home' }
  | { name: 'library'; bookId?: string; tab: LibraryTab }
  | { name: 'document'; docId: string; view: DocumentRouteView; page?: number }
  | { name: 'notFound' };

const VIEW_SEGMENT: Record<Exclude<DocumentRouteView, 'bench'>, string> = {
  rendered: 'lectura',
  source: 'fuente',
  export: 'exportar',
};

const SEGMENT_VIEW: Record<string, DocumentRouteView> = {
  lectura: 'rendered',
  fuente: 'source',
  exportar: 'export',
};

const enc = encodeURIComponent;

export const paths = {
  home: () => '/',
  library: (bookId?: string, tab: LibraryTab = 'documents') =>
    bookId ? `/biblioteca/${enc(bookId)}${tab === 'chat' ? '/consultar' : ''}` : '/biblioteca',
  document: (docId: string, view: DocumentRouteView = 'bench', page?: number) =>
    `/documento/${enc(docId)}${view === 'bench' ? '' : `/${VIEW_SEGMENT[view]}`}${
      page && view === 'bench' ? `?pagina=${page}` : ''
    }`,
};

export function parseRoute(pathname: string, search: string): Route {
  let parts: string[];
  try {
    parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { name: 'notFound' };
  }

  if (parts.length === 0) return { name: 'home' };

  if (parts[0] === 'biblioteca') {
    if (parts.length === 1) return { name: 'library', tab: 'documents' };
    if (parts.length === 2) return { name: 'library', bookId: parts[1], tab: 'documents' };
    if (parts.length === 3 && parts[2] === 'consultar') {
      return { name: 'library', bookId: parts[1], tab: 'chat' };
    }
    return { name: 'notFound' };
  }

  if (parts[0] === 'documento' && parts[1] && parts.length <= 3) {
    const view: DocumentRouteView | undefined = parts[2] ? SEGMENT_VIEW[parts[2]] : 'bench';
    if (!view) return { name: 'notFound' };
    const page = Number.parseInt(new URLSearchParams(search).get('pagina') ?? '', 10);
    return {
      name: 'document',
      docId: parts[1],
      view,
      page: Number.isFinite(page) && page > 0 ? page : undefined,
    };
  }

  return { name: 'notFound' };
}

export type Navigate = (to: string, options?: { replace?: boolean }) => void;

export function useRouter(): { route: Route; navigate: Navigate } {
  const [location, setLocation] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));

  useEffect(() => {
    const onPop = () =>
      setLocation({ pathname: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback<Navigate>((to, options) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname + url.search === window.location.pathname + window.location.search) return;
    if (options?.replace) window.history.replaceState(null, '', url.pathname + url.search);
    else window.history.pushState(null, '', url.pathname + url.search);
    setLocation({ pathname: url.pathname, search: url.search });
  }, []);

  const route = useMemo(() => parseRoute(location.pathname, location.search), [location]);
  return { route, navigate };
}
