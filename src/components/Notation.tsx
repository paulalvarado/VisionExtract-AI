import React from 'react';
import { VisualElementType } from '../types';
import { kindOf } from '../regions';

interface NotationProps {
  type: VisualElementType;
  /** Length of the corner arms, in px. */
  arm?: number;
  /** Line thickness, in px. */
  weight?: number;
  /** Lit shutters draw in the lamp colour instead of their kind colour. */
  lit?: boolean;
  /**
   * Force a colour. On the page the notation draws in neutral ink: the shape
   * carries the kind there, and hue stays off the lit sheet.
   */
  color?: string;
}

/**
 * The corner notation that tells one kind of shutter from another without
 * relying on colour:
 *
 *   table   ⌐ ¬   four full corner brackets — a registered rectangle
 *           L ⌡
 *   chart   ⌐ ¬   two top brackets over a full baseline — an axis
 *           ─────
 *   figure  ·  ·  four short ticks around a centre cross — a sight
 *              +
 */
export const Notation: React.FC<NotationProps> = ({
  type,
  arm = 13,
  weight = 1,
  lit = false,
  color: forced,
}) => {
  const color = forced ?? (lit ? 'var(--lamp)' : kindOf(type).colorVar);
  const h: React.CSSProperties = { position: 'absolute', height: weight, background: color };
  const v: React.CSSProperties = { position: 'absolute', width: weight, background: color };

  if (type === 'chart') {
    return (
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span style={{ ...h, top: 0, left: 0, width: arm }} />
        <span style={{ ...v, top: 0, left: 0, height: arm }} />
        <span style={{ ...h, top: 0, right: 0, width: arm }} />
        <span style={{ ...v, top: 0, right: 0, height: arm }} />
        <span style={{ ...h, bottom: 0, left: 0, right: 0 }} />
      </span>
    );
  }

  if (type === 'image') {
    const tick = Math.max(5, Math.round(arm * 0.55));
    return (
      <span aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span style={{ ...h, top: 0, left: 0, width: tick }} />
        <span style={{ ...v, top: 0, left: 0, height: tick }} />
        <span style={{ ...h, top: 0, right: 0, width: tick }} />
        <span style={{ ...v, top: 0, right: 0, height: tick }} />
        <span style={{ ...h, bottom: 0, left: 0, width: tick }} />
        <span style={{ ...v, bottom: 0, left: 0, height: tick }} />
        <span style={{ ...h, bottom: 0, right: 0, width: tick }} />
        <span style={{ ...v, bottom: 0, right: 0, height: tick }} />
        <span style={{ ...h, top: '50%', left: '50%', width: 9, transform: 'translate(-50%, -50%)' }} />
        <span style={{ ...v, top: '50%', left: '50%', height: 9, transform: 'translate(-50%, -50%)' }} />
      </span>
    );
  }

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span style={{ ...h, top: 0, left: 0, width: arm }} />
      <span style={{ ...v, top: 0, left: 0, height: arm }} />
      <span style={{ ...h, top: 0, right: 0, width: arm }} />
      <span style={{ ...v, top: 0, right: 0, height: arm }} />
      <span style={{ ...h, bottom: 0, left: 0, width: arm }} />
      <span style={{ ...v, bottom: 0, left: 0, height: arm }} />
      <span style={{ ...h, bottom: 0, right: 0, width: arm }} />
      <span style={{ ...v, bottom: 0, right: 0, height: arm }} />
    </span>
  );
};

/** The same notation shrunk to a glyph, for registers and lists. */
export const NotationGlyph: React.FC<{ type: VisualElementType; size?: number; lit?: boolean }> = ({
  type,
  size = 14,
  lit = false,
}) => (
  <span
    className="relative inline-block flex-shrink-0 align-middle"
    style={{ width: size, height: size }}
    aria-hidden="true"
  >
    <Notation type={type} arm={Math.round(size * 0.38)} lit={lit} />
  </span>
);
