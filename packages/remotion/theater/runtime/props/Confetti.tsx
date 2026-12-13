import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { TheaterPropProps } from '../../types';

const COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#c084fc', '#f472b6'];

export const Confetti: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps, width, height }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const t = localF / Math.max(1, fps);
  const total = Math.min(60, Number(prop.props.count ?? 42));

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', zIndex: 32 }}>
      {Array.from({ length: total }).map((_, i) => {
        const fromLeft = i % 2 === 0;
        const h1 = ((i * 137 + 29) % 100) / 100;
        const h2 = ((i * 251 + 61) % 100) / 100;
        const x0 = fromLeft ? width * (0.04 + h1 * 0.14) : width * (0.82 + h1 * 0.14);
        const vx = (fromLeft ? 1 : -1) * (180 + h2 * 440);
        const vy0 = -(380 + h1 * 420);
        const g = 680;
        const x = x0 + vx * t;
        const y = height * 0.72 + vy0 * t + 0.5 * g * t * t;
        const rot = (i * 45 + t * (160 + h2 * 240)) % 360;
        const color = COLORS[i % COLORS.length];
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: 14,
              height: 8,
              borderRadius: 2,
              backgroundColor: color,
              transform: `rotate(${rot.toFixed(1)}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
