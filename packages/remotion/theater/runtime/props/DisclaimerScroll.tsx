import React from 'react';
import { interpolate, spring } from 'remotion';
import type { TheaterPropProps } from '../../types';

export const DisclaimerScroll: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const spr = spring({ frame: localF, fps, config: { damping: 16, stiffness: 190 } });
  const items: string[] = Array.isArray(prop.props.items)
    ? prop.props.items
    : ['本回答可能包含幻觉', '请自行核实以上所有内容', '请勿在生产环境直接运行'];
  const total = Number(prop.props.total ?? items.length);
  const footer: string | undefined = prop.props.footer;

  const progress = interpolate(localF, [4, Math.max(20, prop.durFrames - 8)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const count = Math.max(1, Math.min(total, Math.round(1 + progress * (total - 1))));
  const scrollY = interpolate(progress, [0, 1], [0, Math.max(0, items.length * 32 - 180)], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: prop.props.x ?? '7%',
        bottom: prop.props.bottom ?? '8%',
        width: 520,
        background: '#fbf3e0',
        border: '3px solid #d4b47c',
        borderRadius: 12,
        boxShadow: '0 18px 44px rgba(0,0,0,0.5)',
        padding: '14px 18px',
        color: '#5b3a1a',
        fontFamily: '"Noto Sans SC", system-ui, sans-serif',
        transform: `scale(${spr.toFixed(4)})`,
        transformOrigin: 'bottom left',
        zIndex: 28,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 14, fontWeight: 800 }}>
        <span>⚠ 免责声明</span>
        <span style={{ color: '#b45309', fontFamily: 'monospace' }}>
          {count}/{total}
        </span>
      </div>
      <div style={{ height: 176, overflow: 'hidden', position: 'relative' }}>
        <div style={{ transform: `translateY(${(-scrollY).toFixed(1)}px)` }}>
          {items.map((line, i) => (
            <div key={i} style={{ fontSize: 15, lineHeight: '30px', borderBottom: '1px dashed rgba(180,83,9,0.18)' }}>
              ⚠ {line}
            </div>
          ))}
        </div>
      </div>
      {footer ? (
        <div style={{ marginTop: 10, paddingTop: 8, borderTop: '2px solid #d4b47c', fontSize: 16, fontWeight: 800, color: '#292524' }}>
          {footer}
        </div>
      ) : null}
    </div>
  );
};
