/**
 * Un documento abierto en el banco es una sesión: vive en memoria mientras se
 * trabaja, se autoguarda en la biblioteca y puede tener una tarea larga
 * (reconocimiento o extracción) corriendo en segundo plano aunque se esté
 * mirando otra cosa.
 */

export type TaskKind = 'scan' | 'detect' | 'extract';

export interface BackgroundTask {
  kind: TaskKind;
  /** Página en curso dentro de la pasada, contando desde 1. */
  current: number;
  total: number;
  /** Fracción de la barra; nunca retrocede dentro de una misma pasada. */
  ratio: number;
  /** Fase legible de la pasada, cuando tiene más de una. */
  phase?: string;
  ticket: number;
}

export type SaveState = 'pending' | 'saving' | 'saved' | 'error';

export interface SessionSummary {
  id: string;
  libraryId?: string;
  bookId?: string;
  title: string;
  active: boolean;
  task?: BackgroundTask;
  save?: SaveState;
}

export function taskLabel(task: BackgroundTask): string {
  const count = task.total > 1 ? ` ${task.current}/${task.total}` : '';
  switch (task.kind) {
    case 'scan':
      return `${task.phase ?? 'Reconociendo regiones'}${count}`;
    case 'detect':
      return 'Detectando regiones';
    case 'extract':
      return `Extrayendo${count}`;
  }
}

export function saveLabel(state?: SaveState): string | null {
  switch (state) {
    case 'pending':
      return 'cambios sin guardar';
    case 'saving':
      return 'guardando…';
    case 'saved':
      return 'guardado';
    case 'error':
      return 'no se pudo guardar';
    default:
      return null;
  }
}
