import React from 'react';
import { interpolate, spring } from 'remotion';
import type { TheaterPropProps } from '../../types';

export const Chalkboard: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const spr = spring({ frame: localF, fps, config: { damping: 14, stiffness: 180 } });
  const lines: string[] = Array.isArray(prop.props.lines) ? prop.props.lines : [String(prop.props.text ?? '')];
  const title: string | undefined = prop.props.title;
  const x = prop.props.x ?? '66%';
  const y = prop.props.y ?? '34%';

  const activeIdx = Math.min(
    lines.length - 1,
    Math.floor(
      interpolate(localF, [0, Math.max(12, lines.length * 14)], [0, lines.length], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }),
    ),
  );
  const currentLine = lines[Math.max(0, activeIdx)] ?? '';

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 460,
        minHeight: 168,
        background: '#1e4231',
        border: '10px solid #7c5230',
        borderRadius: 12,
        boxShadow: '0 18px 40px rgba(0,0,0,0.5)',
        padding: '22px 26px',
        boxSizing: 'border-box',
        transform: `scale(${spr.toFixed(4)})`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#f5f2e8',
        fontFamily: '"IBM Plex Mono", "Noto Sans SC", monospace',
        zIndex: 28,
      }}
    >
      {title ? (
        <div style={{ fontSize: 16, color: '#bbf7d0', marginBottom: 8, opacity: 0.85 }}>{title}</div>
      ) : null}
      <div style={{ fontSize: 28, fontWeight: 800, textAlign: 'center', letterSpacing: 0.5 }}>
        {currentLine}
      </div>
    </div>
  );
};
