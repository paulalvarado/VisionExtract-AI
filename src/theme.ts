import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Theme = 'dark' | 'light';

/**
 * Solo se guarda una elección que contradice al sistema. Sin valor guardado,
 * la página sigue la preferencia del sistema operativo.
 */
const STORAGE_KEY = 'color-scheme';

const asTheme = (value: string | null | undefined): Theme | null =>
  value === 'light' || value === 'dark' ? value : null;

function schemeMeta(): HTMLMetaElement | null {
  return document.querySelector('meta[name="color-scheme"]');
}

/** El <meta> es lo que la cascada escucha (ver :root en index.css). */
function applyOverride(override: Theme | null) {
  const meta = schemeMeta();
  if (meta) meta.content = override ?? 'light dark';
}

const systemQuery = () => window.matchMedia('(prefers-color-scheme: dark)');
const systemTheme = (): Theme => (systemQuery().matches ? 'dark' : 'light');

/**
 * The room the bench sits in. The inline script in index.html applies any
 * stored choice before first paint; this hook reads it and flips it.
 *
 * The toggle has two states: follow the system, or the opposite of it. Picking
 * the scheme the system already shows clears the stored choice, so the app goes
 * back to following the system instead of silently pinning it.
 */
export function useTheme(): [Theme, () => void] {
  const [override, setOverride] = useState<Theme | null>(() => asTheme(schemeMeta()?.content));
  const [system, setSystem] = useState<Theme>(systemTheme);

  useEffect(() => {
    const query = systemQuery();
    const onChange = () => setSystem(query.matches ? 'dark' : 'light');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Otra pestaña cambió el tema: esta se pone al día.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return;
      const next = asTheme(e.newValue);
      applyOverride(next);
      setOverride(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const theme = override ?? system;

  const toggle = useCallback(() => {
    // Lo contrario de lo que se ve ahora, no de lo que dice el sistema.
    const target: Theme = theme === 'dark' ? 'light' : 'dark';
    const next = target === system ? null : target;
    try {
      if (next) window.localStorage.setItem(STORAGE_KEY, next);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Almacenamiento bloqueado: el tema se aplica igual en esta sesión.
    }
    applyOverride(next);
    setOverride(next);
  }, [theme, system]);

  return [theme, toggle];
}

export const ThemeContext = createContext<Theme>('dark');

export const useThemeValue = (): Theme => useContext(ThemeContext);

/**
 * Resolve a design token to a concrete value, for libraries that cannot take
 * var(). Colour tokens are written with light-dark(), which a custom property
 * keeps unresolved, so they are read back through a probe's computed colour.
 */
export function token(name: string, fallback = '#000000'): string {
  if (typeof window === 'undefined') return fallback;
  const raw = getComputedStyle(window.document.documentElement).getPropertyValue(name).trim();
  if (!raw) return fallback;
  if (!/light-dark\(|var\(/.test(raw)) return raw;

  const probe = window.document.createElement('span');
  probe.style.display = 'none';
  probe.style.color = `var(${name})`;
  window.document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();
  return resolved || fallback;
}
