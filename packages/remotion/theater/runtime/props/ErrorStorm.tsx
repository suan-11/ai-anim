import React from 'react';
import { interpolate } from 'remotion';
import type { TheaterPropProps } from '../../types';

const DEFAULT_ERRORS = [
  'error[E0499]: cannot borrow `kernel` as mutable more than once',
  'error[E0106]: missing lifetime specifier',
  'error[E0382]: borrow of moved value: `scheduler`',
  'error[E0502]: cannot borrow `memory` as mutable',
  'error: could not compile `claude-os`',
];

export const ErrorStorm: React.FC<TheaterPropProps> = ({ prop, globalFrame }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const count = Math.min(28, Number(prop.props.count ?? 18));
  const messages: string[] = Array.isArray(prop.props.messages) ? prop.props.messages : DEFAULT_ERRORS;
  const shown = Math.floor(
    interpolate(localF, [0, Math.max(12, prop.durFrames * 0.75)], [1, count], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );

  return (
    <div style={{ position: 'absolute', right: prop.props.right ?? 20, bottom: prop.props.bottom ?? 20, width: 340, height: 340, pointerEvents: 'none', zIndex: 29 }}>
      {Array.from({ length: shown }).map((_, i) => {
        const seedX = ((i * 73 + 19) % 130) - 40;
        const seedY = Math.floor(i * 11.5);
        const rot = (((i * 47 + 7) % 19) - 9) * 1.4;
        const msg = messages[i % messages.length];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              right: Math.max(0, seedX),
              bottom: seedY,
              width: 268,
              background: '#2a0f12',
              border: '2px solid #ef4444',
              borderRadius: 8,
              padding: '6px 10px',
              color: '#fca5a5',
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: 12,
              fontWeight: 700,
              boxShadow: '0 6px 14px rgba(0,0,0,0.45)',
              transform: `rotate(${rot.toFixed(1)}deg)`,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {msg}
          </div>
        );
      })}
    </div>
  );
};
