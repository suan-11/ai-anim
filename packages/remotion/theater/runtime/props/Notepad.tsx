import React from 'react';
import { interpolate, spring } from 'remotion';
import type { TheaterPropProps } from '../../types';

export const Notepad: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const spr = spring({ frame: localF, fps, config: { damping: 14, stiffness: 170 } });
  const header = String(prop.props.header ?? '备忘录');
  const text = String(prop.props.text ?? '');
  const signature = prop.props.signature ? String(prop.props.signature) : null;
  const circleHighlight = Boolean(prop.props.circleHighlight);

  const dashOffset = interpolate(localF, [10, 26], [420, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '44%',
        width: 580,
        minHeight: 260,
        background: '#fffdf7',
        backgroundImage: 'repeating-linear-gradient(180deg, transparent 0px, transparent 34px, #dbeafe 34px, #dbeafe 36px)',
        borderRadius: 14,
        boxShadow: '0 24px 60px rgba(0,0,0,0.58)',
        padding: '38px 40px 30px',
        boxSizing: 'border-box',
        transform: `translate(-50%, -50%) scale(${spr.toFixed(4)}) rotate(-1.2deg)`,
        color: '#1e293b',
        fontFamily: '"Noto Serif SC", Georgia, serif',
        zIndex: 34,
      }}
    >
      {/* Spiral rings */}
      <div
        style={{
          position: 'absolute',
          top: -12,
          left: 28,
          right: 28,
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} style={{ width: 12, height: 24, borderRadius: 6, background: '#64748b', border: '2px solid #cbd5e1' }} />
        ))}
      </div>

      <div style={{ fontSize: 16, fontWeight: 700, color: '#64748b', marginBottom: 16, fontFamily: 'system-ui, sans-serif' }}>
        {header}
      </div>

      <div style={{ position: 'relative', fontSize: 38, fontWeight: 900, textAlign: 'center', padding: '18px 0' }}>
        {text}
        {circleHighlight ? (
          <svg
            width="240"
            height="90"
            viewBox="0 0 240 90"
            style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', overflow: 'visible' }}
          >
            <ellipse
              cx="120"
              cy="45"
              rx="105"
              ry="34"
              fill="none"
              stroke="#ef4444"
              strokeWidth="5"
              strokeDasharray="420"
              strokeDashoffset={dashOffset}
              strokeLinecap="round"
            />
          </svg>
        ) : null}
      </div>

      {signature ? (
        <div style={{ textAlign: 'right', fontSize: 18, color: '#64748b', marginTop: 12 }}>
          —— {signature}
        </div>
      ) : null}
    </div>
  );
};
