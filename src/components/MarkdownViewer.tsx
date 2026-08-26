import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MermaidRenderer } from './MermaidRenderer';

interface MarkdownViewerProps {
  content: string;
}

export const MarkdownViewer: React.FC<MarkdownViewerProps> = ({ content }) => {
  return (
    <div className="prose prose-invert max-w-none text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '');
            const language = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            if (language === 'mermaid') {
              return <MermaidRenderer chartCode={codeString} />;
            }

            return (
              <code className={`${className || ''} rounded bg-slate-950 border border-slate-800 px-1.5 py-0.5 font-mono text-sm text-indigo-300`} {...props}>
                {children}
              </code>
            );
          },
          table({ children }) {
            return (
              <div className="my-5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 shadow-xl">
                <table className="w-full text-left text-sm text-slate-200 divide-y divide-slate-800">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }) {
            return <thead className="bg-slate-950 font-bold text-slate-100">{children}</thead>;
          },
          tbody({ children }) {
            return <tbody className="divide-y divide-slate-800/80 bg-slate-900/60">{children}</tbody>;
          },
          tr({ children }) {
            return <tr className="hover:bg-slate-800/60 transition-colors">{children}</tr>;
          },
          th({ children }) {
            return <th className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-indigo-300">{children}</th>;
          },
          td({ children }) {
            return <td className="px-4 py-3 text-sm text-slate-300">{children}</td>;
          },
          h1({ children }) {
            return <h1 className="text-2xl font-bold text-white mt-6 mb-3 pb-2 border-b border-slate-800">{children}</h1>;
          },
          h2({ children }) {
            return <h2 className="text-xl font-bold text-slate-100 mt-5 mb-2.5">{children}</h2>;
          },
          h3({ children }) {
            return <h3 className="text-lg font-semibold text-slate-200 mt-4 mb-2">{children}</h3>;
          },
          p({ children }) {
            return <p className="text-base text-slate-300 leading-relaxed my-3">{children}</p>;
          },
          ul({ children }) {
            return <ul className="list-disc list-inside space-y-1.5 my-3 text-slate-300">{children}</ul>;
          },
          ol({ children }) {
            return <ol className="list-decimal list-inside space-y-1.5 my-3 text-slate-300">{children}</ol>;
          },
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-indigo-500 bg-slate-950/60 border-slate-800 pl-4 py-2.5 my-3 italic text-slate-300 rounded-r-lg">
                {children}
              </blockquote>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
