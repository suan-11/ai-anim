import React from 'react';
import { spring } from 'remotion';
import type { TheaterPropProps } from '../../types';

export const CounterBadge: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps }) => {
  const pulseFrame = Math.max(0, globalFrame - (prop.updatedAtFrame ?? prop.shownAtFrame));
  const spr = spring({ frame: pulseFrame, fps, config: { damping: 12, stiffness: 240, mass: 0.5 } });
  const label = String(prop.props.label ?? '计数');
  const value = String(prop.props.value ?? '×1');
  const color = String(prop.props.color ?? '#6d28d9');

  return (
    <div
      style={{
        position: 'absolute',
        left: prop.props.x ?? '20%',
        top: prop.props.y ?? '18%',
        background: color,
        color: '#ffffff',
        border: '3px solid rgba(255,255,255,0.85)',
        borderRadius: 12,
        padding: '8px 18px',
        fontSize: 24,
        fontWeight: 900,
        fontFamily: '"Noto Sans SC", system-ui, sans-serif',
        boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
        transform: `scale(${(0.75 + 0.25 * spr).toFixed(4)})`,
        zIndex: 30,
      }}
    >
      {label} {value}
    </div>
  );
};
