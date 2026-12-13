import React from 'react';
import { spring } from 'remotion';
import type { CustomTheaterRegistry, TheaterPropProps } from '../../../packages/remotion/theater/types';

/** Example single-episode TSX escape-hatch prop. */
const DemoStamp: React.FC<TheaterPropProps> = ({ prop, globalFrame, fps }) => {
  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const spr = spring({ frame: localF, fps, config: { damping: 11, stiffness: 260, mass: 0.5 } });
  const scale = 1.6 - 0.6 * spr;

  return (
    <div
      style={{
        position: 'absolute',
        left: '10%',
        top: '18%',
        border: '5px solid #ef4444',
        borderRadius: 12,
        padding: '10px 22px',
        color: '#ef4444',
        background: 'rgba(255,255,255,0.92)',
        fontSize: 30,
        fontWeight: 900,
        letterSpacing: 2,
        fontFamily: '"Noto Sans SC", system-ui, sans-serif',
        transform: `rotate(-11deg) scale(${scale.toFixed(4)})`,
        boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
        zIndex: 33,
      }}
    >
      {String(prop.props.text ?? '已采纳')}
    </div>
  );
};

const customRegistry: CustomTheaterRegistry = {
  props: {
    DemoStamp,
  },
};

export default customRegistry;
