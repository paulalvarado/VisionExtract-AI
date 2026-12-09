import React, { useEffect, useRef, useState } from 'react';
import { BookMarked, Home as HomeIcon, Moon, RefreshCw, Sun, X } from 'lucide-react';
import { DocumentState } from '../types';
import { Theme } from '../theme';
import { SessionSummary, saveLabel, taskLabel } from '../sessions';

export type View = 'home' | 'library' | 'editor' | 'database';

interface RailProps {
  document: DocumentState | null;
  currentView: View;
  onSwitchView: (view: View) => void;
  theme: Theme;
  onToggleTheme: () => void;
  /** Los documentos abiertos, con su tarea y su autoguardado. */
  sessions: SessionSummary[];
  onCancelTask: (id: string) => void;
  onOpenSession: (id: string) => void;
}

/**
 * Las tareas largas de todos los documentos abiertos, se esté donde se esté:
 * cuánto llevan, ir a su documento o cancelarlas.
 */
const TaskTray: React.FC<{
  sessions: SessionSummary[];
  onCancelTask: (id: string) => void;
  onOpenSession: (id: string) => void;
}> = ({ sessions, onCancelTask, onOpenSession }) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const running = sessions.filter((s) => s.task);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  useEffect(() => {
    if (running.length === 0) setOpen(false);
  }, [running.length]);

  if (running.length === 0) return null;

  return (
    <div ref={box} className="relative">
      <button
        className="btn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Tareas en segundo plano"
      >
        <RefreshCw className="anim-spin h-3.5 w-3.5" style={{ color: 'var(--lamp)' }} />
        <span className="tabular-nums">
          {running.length} {running.length === 1 ? 'tarea' : 'tareas'}
        </span>
      </button>

      {open && (
        <div
          className="anim-in absolute top-full right-0 z-50 mt-1.5 w-[22rem] max-w-[calc(100vw-1.5rem)] p-1.5"
          style={{
            background: 'var(--chassis-3)',
            border: '1px solid var(--line)',
            borderRadius: 5,
            boxShadow: 'var(--lift-2)',
          }}
        >
          <div className="t-label px-1.5 pt-1 pb-1.5">En segundo plano</div>
          <ul className="space-y-1">
            {running.map((s) => (
              <li
                key={s.id}
                className="rounded-[4px] px-2 py-2"
                style={{ background: s.active ? 'var(--lamp-wash)' : 'var(--chassis-2)' }}
              >
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[0.8125rem] font-semibold text-ink" title={s.title}>
                      {s.title}
                    </div>
                    <div className="t-meta mt-0.5 text-ink-3 tabular-nums">{taskLabel(s.task!)}</div>
                  </div>
                  <button
                    className="btn"
                    onClick={() => {
                      setOpen(false);
                      onOpenSession(s.id);
                    }}
                    title="Ir a este documento en el banco"
                  >
                    Ir
                  </button>
                  <button
                    className="btn btn-sq btn-ghost"
                    onClick={() => onCancelTask(s.id)}
                    aria-label={`Cancelar la tarea de ${s.title}`}
                    title="Cancelar. Lo que ya terminó se conserva."
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <progress
                  className="meter mt-1.5"
                  max={1}
                  value={s.task!.ratio}
                  aria-label={`${s.title}: ${taskLabel(s.task!)}`}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** The product mark: a sheet with one region shuttered out of it. */
const Mark: React.FC = () => (
  <svg width="20" height="24" viewBox="0 0 20 24" fill="none" aria-hidden="true">
    <rect x="0.5" y="0.5" width="19" height="23" stroke="var(--ink-3)" />
    <path d="M4 5h12M4 8h12M4 11h7" stroke="var(--ink-4)" strokeWidth="1" />
    <rect x="4" y="14" width="12" height="6" fill="var(--lamp)" opacity="0.16" />
    <path d="M4 14h3M4 14v3M16 14h-3M16 14v3M4 20h3M4 20v-3M16 20h-3M16 20v-3" stroke="var(--lamp)" strokeWidth="1.25" />
  </svg>
);

export const Rail: React.FC<RailProps> = ({
  document,
  currentView,
  onSwitchView,
  theme,
  onToggleTheme,
  sessions,
  onCancelTask,
  onOpenSession,
}) => {
  const extracted = document?.pages.filter((p) => Boolean(p.markdownResult)).length ?? 0;
  const active = sessions.find((s) => s.active);
  const saved = saveLabel(active?.save);

  return (
    <header
      className="relative z-30 flex h-14 flex-shrink-0 items-center gap-3 border-b border-line bg-chassis px-3 md:px-4"
      style={{ boxShadow: 'var(--lift-1)' }}
    >
      {/* Identity */}
      <div className="flex min-w-0 flex-shrink items-center gap-2.5">
        <span className="flex-shrink-0">
          <Mark />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[0.8125rem] leading-tight font-semibold tracking-tight text-ink">
            VisionExtract <span className="text-ink-3">AI</span>
          </div>
          {document ? (
            <div className="t-meta mt-0.5 hidden items-center gap-1.5 text-ink-3 sm:flex">
              <span className="max-w-[9rem] truncate lg:max-w-[16rem]" title={document.title}>
                {document.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className={extracted > 0 ? 'text-ok' : undefined}>
                {extracted}/{document.totalPages} extraídas
              </span>
              {saved && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    style={{
                      color:
                        active?.save === 'error'
                          ? 'var(--bad)'
                          : active?.save === 'saved'
                            ? undefined
                            : 'var(--warn)',
                    }}
                  >
                    {saved}
                  </span>
                </>
              )}
            </div>
          ) : (
            <div className="t-meta mt-0.5 hidden text-ink-4 sm:block">banco de extracción</div>
          )}
        </div>
      </div>

      {/* Bench actions */}
      <div className="ml-auto flex flex-shrink-0 items-center gap-2">
        <TaskTray sessions={sessions} onCancelTask={onCancelTask} onOpenSession={onOpenSession} />

        <div className="seg" role="tablist" aria-label="Superficie de trabajo">
          <button
            role="tab"
            aria-selected={currentView === 'home'}
            onClick={() => onSwitchView('home')}
            aria-label="Inicio"
            title="La pantalla de entrada, para cargar otro documento"
          >
            <HomeIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Inicio</span>
          </button>

          <button
            role="tab"
            aria-selected={currentView === 'library'}
            onClick={() => onSwitchView('library')}
            aria-label="Biblioteca"
            title="Los libros guardados y la consulta sobre ellos"
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Biblioteca</span>
          </button>
        </div>

        <button
          className="btn btn-sq"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Pasar al banco de día' : 'Pasar al banco oscuro'}
          aria-label={theme === 'dark' ? 'Pasar al banco de día' : 'Pasar al banco oscuro'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
};
