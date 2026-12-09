import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MermaidRenderer } from './MermaidRenderer';
import { PageAssets, looksLikeFileName, resolveAsset } from '../utils/markdown';

interface MarkdownViewerProps {
  content: string;
  /**
   * The crops of the page. The model writes `01_recorte.png` in the body, and
   * that filename is the only bridge back to the pixels of the crop.
   */
  assets?: PageAssets;
}

/** `cleanIndexes` writes the page number of an index row as a link to #page-N. */
const PAGE_LINK = /^#page-(\d+)$/;
const INLINE_SOURCE = /^(data:|blob:|https?:\/\/)/i;

const Figure: React.FC<{ src: string; alt: string; caption: string }> = ({ src, alt, caption }) => (
  <span className="doc-figure">
    <img src={src} alt={alt} className="doc-figure-img" loading="lazy" decoding="async" />
    {caption && <span className="doc-figure-cap">{caption}</span>}
  </span>
);

/** A reference that resolves to nothing still has to say so, calmly. */
const MissingFigure: React.FC<{ name: string; caption: string }> = ({ name, caption }) => (
  <span className="doc-figure doc-figure-gap" role="img" aria-label={caption || name}>
    <span className="t-meta text-ink-3">{name || 'recorte'}</span>
    <span className="t-meta text-ink-4">este recorte no llegó al documento</span>
  </span>
);

type Nodes = React.ReactNode[];

/**
 * Lifts the page number off the end of an index row. The link written by
 * `cleanIndexes` is the one marker that survives the Markdown parser with a
 * structure we can rely on, so an index is styled from the row, never guessed.
 */
function splitIndexRow(nodes: Nodes): { title: Nodes; page: string } | null {
  const arr = React.Children.toArray(nodes);
  const last = arr[arr.length - 1];
  if (!React.isValidElement(last)) return null;

  const href = (last.props as { href?: unknown }).href;
  const match = typeof href === 'string' ? PAGE_LINK.exec(href) : null;
  if (!match) return null;

  const title = arr.slice(0, -1);
  const tail = title[title.length - 1];
  if (typeof tail === 'string') title[title.length - 1] = tail.replace(/[\s\u2013\u2014-]+$/, '');
  return { title, page: match[1] };
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({ content, assets }) => (
  <div className="doc">
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        code({ className, children, ...props }) {
          const language = /language-(\w+)/.exec(className || '')?.[1] ?? '';
          const source = String(children).replace(/\n$/, '');

          if (language === 'mermaid') return <MermaidRenderer chartCode={source} />;

          if (className?.includes('language-')) {
            return (
              <pre
                className="t-meta my-4 overflow-x-auto p-3 whitespace-pre-wrap"
                style={{ background: 'var(--stage)', border: '1px solid var(--line)', borderRadius: 5 }}
              >
                <code {...props}>{children}</code>
              </pre>
            );
          }

          return (
            <code
              className="t-meta"
              style={{
                background: 'var(--stage)',
                border: '1px solid var(--line)',
                borderRadius: 3,
                padding: '0.075em 0.3em',
                color: 'var(--ink)',
              }}
              {...props}
            >
              {children}
            </code>
          );
        },
        pre({ children }) {
          return <>{children}</>;
        },
        table({ children }) {
          return (
            <div
              className="my-4 overflow-x-auto"
              style={{ border: '1px solid var(--line)', borderRadius: 5 }}
            >
              <table className="w-full border-collapse text-left text-[0.8125rem]">{children}</table>
            </div>
          );
        },
        thead({ children }) {
          return (
            <thead style={{ background: 'var(--chassis)', borderBottom: '1px solid var(--line)' }}>
              {children}
            </thead>
          );
        },
        tr({ children }) {
          return <tr style={{ borderTop: '1px solid var(--line-faint)' }}>{children}</tr>;
        },
        th({ children }) {
          return (
            <th className="t-label px-3 py-2 align-bottom whitespace-nowrap" style={{ color: 'var(--ink-2)' }}>
              {children}
            </th>
          );
        },
        td({ children }) {
          return (
            <td className="px-3 py-2 align-top tabular-nums" style={{ color: 'var(--ink)' }}>
              {children}
            </td>
          );
        },
        blockquote({ children }) {
          return (
            <blockquote
              className="my-4 py-1 pl-3.5"
              style={{ borderLeft: '1px solid var(--lamp)', color: 'var(--ink-2)' }}
            >
              {children}
            </blockquote>
          );
        },
        li({ children }) {
          const arr = React.Children.toArray(children);
          const head = arr[0];
          // A loose list wraps the text of the item in a paragraph; a nested
          // list stays a sibling of that paragraph.
          const loose = React.isValidElement(head) && head.type === 'p';
          const row = loose
            ? splitIndexRow((head.props as { children?: React.ReactNode }).children as Nodes)
            : splitIndexRow(arr);

          if (!row) return <li>{children}</li>;

          return (
            <li className="doc-index-item">
              <span className="doc-index-row">
                <span className="doc-index-title">{row.title}</span>
                <span className="doc-index-page">{row.page}</span>
              </span>
              {loose ? arr.slice(1) : null}
            </li>
          );
        },
        img({ src, alt }) {
          const reference = typeof src === 'string' ? src : undefined;
          const caption = alt && !looksLikeFileName(alt) ? alt : '';

          // A self-contained image needs no help from the register.
          if (reference && INLINE_SOURCE.test(reference)) {
            return <Figure src={reference} alt={alt ?? ''} caption={caption} />;
          }

          const asset = resolveAsset(assets, reference, alt);

          if (asset?.dataUrl) {
            return <Figure src={asset.dataUrl} alt={alt || asset.label} caption={caption} />;
          }

          return <MissingFigure name={reference || asset?.fileName || ''} caption={caption} />;
        },
      }}
    >
      {content}
    </ReactMarkdown>
  </div>
);
