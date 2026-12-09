import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, FileText, Layers, Package, RefreshCw } from 'lucide-react';
import { BoilerplateBands, DocumentState, PageData } from '../types';
import { LazyMarkdownViewer as MarkdownViewer } from './LazyMarkdownViewer';
import { PageRibbon } from './PageRibbon';
import { NotationGlyph } from './Notation';
import { REGION_ORDER, kindOf } from '../regions';
import { assetsOfPage, cleanIndexes } from '../utils/markdown';
import { hasBoilerplate } from '../utils/boilerplate';

interface DocumentViewProps {
  document: DocumentState;
  onExtractPageAgain: (pageNumber: number) => void;
  onGoToPageOnBench: (pageNumber: number) => void;
  isProcessing: boolean;
}

type Tab = 'rendered' | 'raw' | 'inputs';
const ALL = -1;

const slug = (s: string) => s.toLowerCase().replace(/[^\wÀ-ɏ]+/g, '_').replace(/^_|_$/g, '');

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** What the plate of a page says about it, in the register's own words. */
export function plateMeta(page: PageData): string {
  const regions =
    page.crops.length === 0
      ? 'sin regiones'
      : `${page.crops.length} ${page.crops.length === 1 ? 'recorte' : 'recortes'}`;
  const kinds = REGION_ORDER.filter((type) => page.crops.some((crop) => crop.type === type)).map((type) =>
    kindOf(type).label.toLowerCase()
  );
  return kinds.length > 0 ? `${regions} · ${kinds.join(', ')}` : regions;
}

function boilerplateLabel(bands: BoilerplateBands): string {
  const parts = [bands.header && 'membrete', bands.footer && 'pie'].filter(Boolean);
  return `${parts.join(' y ')} retirado${parts.length > 1 ? 's' : ''}`;
}

function boilerplateTitle(bands: BoilerplateBands): string {
  const parts = [bands.header && 'el encabezado', bands.footer && 'el pie'].filter(Boolean);
  return `${parts.join(' y ')} se repite${parts.length > 1 ? 'n' : ''} en las ${bands.comparedPages} páginas, así que se retiró de la imagen que lee el modelo para no repetirlo en el Markdown.`;
}

export const DocumentView: React.FC<DocumentViewProps> = ({
  document,
  onExtractPageAgain,
  onGoToPageOnBench,
  isProcessing,
}) => {
  const [scope, setScope] = useState<number>(ALL);
  const [tab, setTab] = useState<Tab>('rendered');
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  const consolidated = useMemo(
    () =>
      document.pages
        .map((p) =>
          p.markdownResult
            ? `<!-- ===== PÁGINA ${p.pageNumber} ===== -->\n\n${cleanIndexes(p.markdownResult)}`
            : `<!-- ===== PÁGINA ${p.pageNumber} ===== -->\n\n*(Página ${p.pageNumber} todavía sin extraer)*`
        )
        .join('\n\n---\n\n'),
    [document.pages]
  );

  const scopedPage = scope === ALL ? null : document.pages.find((p) => p.pageNumber === scope) ?? null;
  const markdown =
    scope === ALL
      ? consolidated
      : scopedPage?.markdownResult
        ? cleanIndexes(scopedPage.markdownResult)
        : `*(Página ${scope} todavía sin extraer)*`;

  const visiblePages = scope === ALL ? document.pages : scopedPage ? [scopedPage] : [];
  const boilerplate = hasBoilerplate(document.boilerplate) ? document.boilerplate ?? null : null;

  const stats = useMemo(() => {
    const all = document.pages.flatMap((p) => p.crops);
    return {
      tables: all.filter((c) => c.type === 'table').length,
      charts: all.filter((c) => c.type === 'chart').length,
      figures: all.filter((c) => c.type === 'image').length,
      extracted: document.pages.filter((p) => Boolean(p.markdownResult)).length,
    };
  }, [document.pages]);

  const nothingExtracted = stats.extracted === 0;

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (err) {
      console.error('No se pudo copiar al portapapeles:', err);
    }
  };

  const downloadMarkdown = () =>
    saveBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), `${slug(document.title)}.md`);

  const downloadJson = () =>
    saveBlob(
      new Blob(
        [
          JSON.stringify(
            {
              documentId: document.id,
              title: document.title,
              totalPages: document.totalPages,
              exportedAt: new Date().toISOString(),
              engine: 'gemini-3.7-flash',
              summary: { ...stats },
              boilerplate: document.boilerplate ?? null,
              pages: document.pages.map((p) => ({
                pageNumber: p.pageNumber,
                extractedAt: p.extractedAt ?? null,
                crops: p.crops.map((c) => ({
                  fileName: c.fileName,
                  type: c.type,
                  label: c.label,
                  box: c.box,
                })),
                markdown: p.markdownResult ?? '',
              })),
              consolidatedMarkdown: consolidated,
            },
            null,
            2
          ),
        ],
        { type: 'application/json' }
      ),
      `${slug(document.title)}.json`
    );

  const downloadPackage = async () => {
    setZipping(true);
    try {
      // JSZip solo hace falta al exportar: se descarga al pulsar.
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      zip.file('documento.md', consolidated);
      zip.file(
        'registro.json',
        JSON.stringify(
          {
            title: document.title,
            engine: 'gemini-3.7-flash',
            boilerplate: document.boilerplate ?? null,
            pages: document.pages.map((p) => ({
              pageNumber: p.pageNumber,
              crops: p.crops.map((c) => ({ fileName: c.fileName, type: c.type, label: c.label, box: c.box })),
              markdown: p.markdownResult ?? '',
            })),
          },
          null,
          2
        )
      );

      const crops = zip.folder('recortes');
      const occluded = zip.folder('paginas_ocluidas');
      const originals = zip.folder('paginas_originales');

      for (const p of document.pages) {
        const n = String(p.pageNumber).padStart(2, '0');
        if (p.dataUrl) originals?.file(`pagina_${n}.png`, p.dataUrl.split(',')[1], { base64: true });
        if (p.redactedDataUrl)
          occluded?.file(`pagina_${n}_ocluida.png`, p.redactedDataUrl.split(',')[1], { base64: true });
        for (const crop of p.crops) {
          if (crop.dataUrl)
            crops?.file(`p${n}_${crop.fileName}`, crop.dataUrl.split(',')[1], { base64: true });
        }
      }

      saveBlob(await zip.generateAsync({ type: 'blob' }), `${slug(document.title)}_paquete.zip`);
    } catch (err) {
      console.error('No se pudo construir el paquete:', err);
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <PageRibbon
        pages={document.pages}
        currentPage={scope}
        onSelectPage={(n) => {
          setScope(n);
          if (tab === 'inputs') return;
        }}
        leading={
          <button
            onClick={() => {
              setScope(ALL);
              if (tab === 'inputs') setTab('rendered');
            }}
            aria-current={scope === ALL ? 'page' : undefined}
            className="mb-1 flex flex-shrink-0 items-center justify-center gap-1.5 rounded-[3px] border px-2 py-1.5 transition-colors md:w-full"
            style={{
              borderColor: scope === ALL ? 'var(--lamp)' : 'var(--line)',
              background: scope === ALL ? 'var(--lamp-wash)' : 'var(--chassis-2)',
              color: scope === ALL ? 'var(--lamp)' : 'var(--ink-3)',
            }}
            title="Ver todas las páginas como un solo documento"
          >
            <Layers className="h-3.5 w-3.5" />
            <span className="t-meta">Todo</span>
          </button>
        }
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Tabs & exports */}
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-chassis px-3 py-2 md:px-4">
          <div className="seg" role="tablist" aria-label="Vista del documento">
            <button role="tab" aria-selected={tab === 'rendered'} onClick={() => setTab('rendered')}>
              <FileText className="h-3.5 w-3.5" />
              <span>Documento</span>
            </button>
            <button role="tab" aria-selected={tab === 'raw'} onClick={() => setTab('raw')}>
              <Code2 className="h-3.5 w-3.5" />
              <span>Fuente</span>
            </button>
            {scopedPage && (
              <button role="tab" aria-selected={tab === 'inputs'} onClick={() => setTab('inputs')}>
                <Layers className="h-3.5 w-3.5" />
                <span>Insumos</span>
                <span className="t-meta text-ink-3">{scopedPage.crops.length}</span>
              </button>
            )}
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {scopedPage && (
              <button
                className="btn"
                onClick={() => onExtractPageAgain(scopedPage.pageNumber)}
                disabled={isProcessing}
                title={`Volver a llamar al modelo para la página ${scopedPage.pageNumber}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isProcessing ? 'anim-spin' : ''}`} />
                <span className="hidden sm:inline">Re-extraer</span>
              </button>
            )}
            <button className="btn" onClick={copyMarkdown} title="Copiar el Markdown en pantalla">
              {copied ? (
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--ok)' }} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button className="btn" onClick={downloadMarkdown} title="Descargar el Markdown en pantalla">
              <Download className="h-3.5 w-3.5" />
              <span className="t-meta">.md</span>
            </button>
            <button className="btn" onClick={downloadJson} title="Descargar el registro completo en JSON">
              <Download className="h-3.5 w-3.5" />
              <span className="t-meta">.json</span>
            </button>
            <button className="btn btn-lamp" onClick={downloadPackage} disabled={zipping}>
              {zipping ? <RefreshCw className="anim-spin h-3.5 w-3.5" /> : <Package className="h-3.5 w-3.5" />}
              <span>{zipping ? 'Empaquetando…' : 'Paquete completo'}</span>
            </button>
          </div>
        </div>

        {/* Panes */}
        <div className="min-h-0 flex-1 overflow-y-auto bg-stage">
          {nothingExtracted && tab !== 'inputs' ? (
            <div className="mx-auto flex min-h-full max-w-[34rem] flex-col items-center justify-center px-5 py-14 text-center">
              <p className="text-base font-semibold text-ink">Todavía no hay nada extraído.</p>
              <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-2">
                Vuelve al banco, marca las regiones visuales de una página y pulsa{' '}
                <span className="text-ink">Extraer página</span>. El resultado aparecerá aquí, página a página.
              </p>
              <button className="btn mt-4" onClick={() => onGoToPageOnBench(document.currentPage)}>
                Ir al banco
              </button>
            </div>
          ) : tab === 'rendered' ? (
            <div className="px-4 py-6 md:px-8 md:py-9">
              <div className="mx-auto max-w-[52rem]">
                <header className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h1 className="text-[0.9375rem] font-semibold tracking-tight text-ink">{document.title}</h1>
                  <span className="t-meta text-ink-3">
                    {scope === ALL
                      ? `${document.totalPages} ${document.totalPages === 1 ? 'página' : 'páginas'} · ${stats.extracted} extraídas`
                      : `página ${scope} de ${document.totalPages}`}
                  </span>
                  {boilerplate && scope === ALL && (
                    <span
                      className="t-meta"
                      style={{ color: 'var(--lamp)' }}
                      title={boilerplateTitle(boilerplate)}
                    >
                      {boilerplateLabel(boilerplate)}
                    </span>
                  )}
                </header>

                {visiblePages.map((page) => (
                  <section key={page.pageNumber} className="doc-page">
                    <header className="doc-page-plate">
                      {scope === ALL ? (
                        <button
                          className="doc-page-tag"
                          onClick={() => setScope(page.pageNumber)}
                          title={`Ver solo la página ${page.pageNumber}`}
                        >
                          <span>página</span>
                          <span className="doc-page-tag-num">{String(page.pageNumber).padStart(2, '0')}</span>
                        </button>
                      ) : (
                        <span className="doc-page-tag">
                          <span>página</span>
                          <span className="doc-page-tag-num">{String(page.pageNumber).padStart(2, '0')}</span>
                        </span>
                      )}
                      <span className="doc-page-rule" aria-hidden="true" />
                      <span className="doc-page-meta t-meta text-ink-4">{plateMeta(page)}</span>
                    </header>

                    {page.markdownResult ? (
                      <MarkdownViewer
                        content={cleanIndexes(page.markdownResult, 'render')}
                        assets={assetsOfPage(page)}
                      />
                    ) : (
                      <div className="flex flex-col items-start gap-2.5">
                        <p className="text-[0.8125rem] text-ink-2">
                          {page.crops.length === 0
                            ? 'Esta página se leerá entera como texto: no tiene regiones marcadas.'
                            : `${page.crops.length} ${page.crops.length === 1 ? 'región lista' : 'regiones listas'}, todavía sin extraer.`}
                        </p>
                        <button className="btn" onClick={() => onGoToPageOnBench(page.pageNumber)}>
                          Ir al banco
                        </button>
                      </div>
                    )}
                  </section>
                ))}
              </div>
            </div>
          ) : tab === 'raw' ? (
            <div className="px-4 py-6 md:px-8 md:py-9">
              <div className="mx-auto max-w-[52rem]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="t-label">
                    {scope === ALL ? `${slug(document.title)}.md` : `página_${scope}.md`}
                  </span>
                  <span className="t-meta text-ink-4 tabular-nums">{markdown.length} caracteres</span>
                </div>
                <pre
                  className="t-meta overflow-x-auto p-5 leading-relaxed whitespace-pre-wrap"
                  style={{
                    background: 'var(--chassis-2)',
                    border: '1px solid var(--line)',
                    borderRadius: 6,
                    color: 'var(--ink-2)',
                  }}
                >
                  {markdown}
                </pre>
              </div>
            </div>
          ) : (
            scopedPage && (
              <div className="mx-auto max-w-[68rem] px-4 py-6 md:px-8 md:py-9">
                <p className="mb-5 max-w-[60ch] text-[0.8125rem] leading-relaxed text-ink-2">
                  Esto es exactamente lo que recibió el modelo para la página {scopedPage.pageNumber}: la
                  página con sus regiones borradas y rotuladas, más cada recorte por separado.
                </p>

                {boilerplate && (
                  <p
                    className="mb-5 flex max-w-[60ch] items-start gap-2 text-[0.8125rem] leading-relaxed"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 inline-block h-1.5 w-1.5 flex-shrink-0"
                      style={{ background: 'var(--lamp)' }}
                    />
                    <span>
                      Se detectó que{' '}
                      {[boilerplate.header && 'el encabezado', boilerplate.footer && 'el pie']
                        .filter(Boolean)
                        .join(' y ')}{' '}
                      {boilerplate.header && boilerplate.footer ? 'se repiten' : 'se repite'} en las{' '}
                      {boilerplate.comparedPages} páginas del documento.{' '}
                      {document.showBoilerplate
                        ? 'Ahora mismo se envía al modelo, así que puede reaparecer capítulo a capítulo. Se retira desde el banco.'
                        : 'Por eso esas bandas aparecen en blanco: se retiran antes de enviar la página, para que el Markdown no las repita capítulo a capítulo. Puedes devolverlas desde el banco.'}
                    </span>
                  </p>
                )}

                <div className="grid gap-5 lg:grid-cols-2">
                  <section>
                    <h2 className="t-label mb-2">Página ocluida</h2>
                    <div
                      className="flex justify-center p-3"
                      style={{ background: 'var(--chassis)', border: '1px solid var(--line)', borderRadius: 6 }}
                    >
                      <img
                        src={scopedPage.redactedDataUrl || scopedPage.dataUrl}
                        alt={`Página ${scopedPage.pageNumber} con sus regiones ocluidas`}
                        className="sheet max-h-[28rem] w-auto object-contain"
                      />
                    </div>
                    {!scopedPage.redactedDataUrl && (
                      <p className="t-meta mt-1.5 text-ink-4">
                        Sin oclusión generada: se muestra la página original.
                      </p>
                    )}
                  </section>

                  <section className="min-w-0">
                    <h2 className="t-label mb-2">
                      Recortes enviados · {String(scopedPage.crops.length).padStart(2, '0')}
                    </h2>

                    {scopedPage.crops.length === 0 ? (
                      <p className="t-meta text-ink-3">
                        Esta página se envió entera, sin regiones recortadas.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {scopedPage.crops.map((crop) => (
                          <li
                            key={crop.id}
                            className="p-2.5"
                            style={{
                              background: 'var(--chassis)',
                              border: '1px solid var(--line)',
                              borderRadius: 5,
                            }}
                          >
                            <div className="mb-1.5 flex flex-wrap items-center gap-2">
                              <NotationGlyph type={crop.type} size={14} />
                              <span className="t-meta font-semibold text-ink">{crop.fileName}</span>
                              <span className="t-meta text-ink-4">→ {kindOf(crop.type).becomes}</span>
                              <span className="ml-auto truncate text-[0.8125rem] text-ink-2">{crop.label}</span>
                            </div>
                            {crop.dataUrl ? (
                              <div className="flex justify-center p-1.5" style={{ background: 'var(--stage)' }}>
                                <img
                                  src={crop.dataUrl}
                                  alt={crop.label}
                                  className="max-h-40 w-auto object-contain"
                                />
                              </div>
                            ) : (
                              <p className="t-meta text-ink-4">
                                x {crop.box.x}% · y {crop.box.y}% · {crop.box.width}×{crop.box.height}% — se
                                recorta al extraer
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            )
          )}
        </div>

        {/* Ledger */}
        <div className="t-meta flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line bg-chassis px-3 py-1.5 text-ink-3 md:px-4">
          <span>
            <span className="text-ink">{stats.extracted}</span>/{document.totalPages} páginas extraídas
          </span>
          <span style={{ color: 'var(--mark-table)' }}>
            {stats.tables} {stats.tables === 1 ? 'tabla' : 'tablas'}
          </span>
          <span style={{ color: 'var(--mark-chart)' }}>
            {stats.charts} {stats.charts === 1 ? 'gráfico' : 'gráficos'}
          </span>
          <span style={{ color: 'var(--mark-figure)' }}>
            {stats.figures} {stats.figures === 1 ? 'figura' : 'figuras'}
          </span>
          <span className="ml-auto text-ink-4">gemini-3.7-flash · GFM + Mermaid</span>
        </div>
      </div>
    </div>
  );
};
