import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: 'system-ui, -apple-system, sans-serif',
});

interface MermaidRendererProps {
  chartCode: string;
}

export const MermaidRenderer: React.FC<MermaidRendererProps> = ({ chartCode }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const renderChart = async () => {
      if (!chartCode.trim()) return;
      try {
        setError(null);
        const id = `mermaid_${Math.random().toString(36).substring(2, 9)}`;
        const { svg } = await mermaid.render(id, chartCode.trim());
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err: any) {
        if (isMounted) {
          console.warn('Mermaid rendering note:', err);
          setError(err?.message || 'No se pudo renderizar la sintaxis de diagrama Mermaid');
        }
      }
    };

    renderChart();

    return () => {
      isMounted = false;
    };
  }, [chartCode]);

  if (error) {
    return (
      <div className="my-3 rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-xs font-mono text-amber-300 shadow-md">
        <div className="font-semibold text-amber-200 mb-1 flex items-center gap-1.5">
          <span>⚠️ Diagrama Mermaid (Vista de Código Fuente):</span>
        </div>
        <pre className="overflow-x-auto whitespace-pre-wrap">{chartCode}</pre>
      </div>
    );
  }

  return (
    <div className="my-5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
      <div
        ref={containerRef}
        className="flex justify-center bg-white/95 p-4 rounded-lg"
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    </div>
  );
};
