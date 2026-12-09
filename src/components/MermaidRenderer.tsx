import React, { useEffect, useState } from 'react';
import { token, useThemeValue } from '../theme';

type Mermaid = typeof import('mermaid').default;

/**
 * Mermaid arrastra cytoscape, katex y decenas de diagramas: más de 1 MB. Se
 * descarga solo cuando un documento trae un diagrama.
 */
let mermaidPromise: Promise<Mermaid> | null = null;
const loadMermaid = () => (mermaidPromise ??= import('mermaid').then((m) => m.default));

interface MermaidRendererProps {
  chartCode: string;
}

let seq = 0;

/** Diagrams are drawn in the bench's own palette, not in a library default. */
function configure(mermaid: Mermaid) {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: token('--sans', 'sans-serif'),
    fontSize: 13,
    themeVariables: {
      background: token('--chassis-2', '#ffffff'),
      primaryColor: token('--chassis-3', '#ffffff'),
      primaryTextColor: token('--ink', '#000000'),
      primaryBorderColor: token('--line-strong', '#888888'),
      secondaryColor: token('--chassis', '#eeeeee'),
      tertiaryColor: token('--chassis', '#eeeeee'),
      lineColor: token('--ink-3', '#888888'),
      textColor: token('--ink', '#000000'),
      mainBkg: token('--chassis-3', '#ffffff'),
      nodeBorder: token('--line-strong', '#888888'),
      clusterBkg: token('--chassis', '#eeeeee'),
      clusterBorder: token('--line', '#cccccc'),
      edgeLabelBackground: token('--chassis-2', '#ffffff'),
      titleColor: token('--ink', '#000000'),
      noteBkgColor: token('--lamp-wash', '#fff8e0'),
      noteTextColor: token('--ink', '#000000'),
      noteBorderColor: token('--lamp', '#e8a33d'),
      pie1: token('--mark-table', '#6fb894'),
      pie2: token('--mark-chart', '#6c9fd4'),
      pie3: token('--mark-figure', '#a98ecb'),
      pie4: token('--lamp', '#e8a33d'),
    },
  });
}

export const MermaidRenderer: React.FC<MermaidRendererProps> = ({ chartCode }) => {
  const theme = useThemeValue();
  const [svg, setSvg] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const code = chartCode.trim();
    if (!code) return;

    (async () => {
      try {
        setFailed(false);
        const mermaid = await loadMermaid();
        if (!alive) return;
        configure(mermaid);
        const { svg: out } = await mermaid.render(`mmd_${++seq}`, code);
        if (alive) setSvg(out);
      } catch (err) {
        console.warn('Mermaid no pudo renderizar el diagrama:', err);
        if (alive) setFailed(true);
      }
    })();

    return () => {
      alive = false;
    };
  }, [chartCode, theme]);

  if (failed) {
    return (
      <figure className="my-4">
        <figcaption className="t-label mb-1.5" style={{ color: 'var(--warn)' }}>
          Diagrama no renderizable · código fuente
        </figcaption>
        <pre
          className="t-meta overflow-x-auto p-3 whitespace-pre-wrap"
          style={{
            background: 'var(--stage)',
            border: '1px solid var(--line)',
            color: 'var(--ink-2)',
            borderRadius: 5,
          }}
        >
          {chartCode.trim()}
        </pre>
      </figure>
    );
  }

  return (
    <figure
      className="my-4 overflow-x-auto p-4"
      style={{ background: 'var(--chassis-2)', border: '1px solid var(--line)', borderRadius: 5 }}
    >
      <div className="flex justify-center" dangerouslySetInnerHTML={{ __html: svg }} />
    </figure>
  );
};
