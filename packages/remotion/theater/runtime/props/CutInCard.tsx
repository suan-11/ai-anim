import React from 'react';
import { AbsoluteFill, Img, interpolate, spring } from 'remotion';
import { safeFadeOutStart } from '../../compiler/timing.mjs';
import { resolveTaskAsset } from '../../assets';
import type { TheaterPropProps } from '../../types';

export const CutInCard: React.FC<TheaterPropProps> = ({
  taskId,
  prop,
  globalFrame,
  fps,
  compiled,
}) => {
  const actorId = String(prop.props.actor ?? '');
  const spec = compiled.cast[actorId];
  const accent = String(prop.props.accentColor ?? spec?.themeColor ?? '#10a37f');
  const label = String(prop.props.label ?? spec?.name ?? actorId);
  const fullArtUrl = resolveTaskAsset(taskId, spec?.fullArt ?? spec?.poses?.[spec?.defaultPose ?? 'idle']);

  const localF = Math.max(0, globalFrame - prop.shownAtFrame);
  const dur = Math.max(1, prop.durFrames);
  const enter = spring({ frame: localF, fps, config: { damping: 14, stiffness: 190, mass: 0.7 } });
  const fadeOutStart = safeFadeOutStart(dur, 6);
  const exit = dur > 1
    ? interpolate(localF, [fadeOutStart, dur], [1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    : 1;
  const cardSlideX = interpolate(enter, [0, 1], [-180, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const textSlideX = interpolate(enter, [0, 1], [160, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        background: 'rgba(8, 10, 16, 0.78)',
        opacity: exit,
        overflow: 'hidden',
        zIndex: 42,
      }}
    >
      {/* Diagonal colored banner */}
      <div
        style={{
          position: 'absolute',
          left: '-10%',
          top: '31%',
          width: '120%',
          height: '38%',
          background: accent,
          transform: `rotate(-4deg) scaleY(${enter.toFixed(4)})`,
          borderTop: '5px solid #ffffff',
          borderBottom: '5px solid #ffffff',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          paddingRight: '18%',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            color: '#ffffff',
            fontSize: 82,
            fontWeight: 900,
            fontStyle: 'italic',
            letterSpacing: 4,
            fontFamily: '"Noto Sans SC", system-ui, sans-serif',
            textShadow: '0 6px 20px rgba(0,0,0,0.35)',
            transform: `translateX(${textSlideX.toFixed(1)}px)`,
          }}
        >
          {label}
        </div>
      </div>

      {/* Character card on the left */}
      <div
        style={{
          position: 'absolute',
          left: '14%',
          top: '10%',
          width: '28%',
          height: '80%',
          background: '#ffffff',
          borderRadius: 18,
          border: '6px solid #ffffff',
          boxShadow: '0 20px 54px rgba(0,0,0,0.55)',
          transform: `rotate(-3deg) translateX(${cardSlideX.toFixed(1)}px)`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {fullArtUrl ? (
          <Img src={fullArtUrl} style={{ width: '94%', height: '94%', objectFit: 'contain' }} />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              background: `linear-gradient(155deg, ${accent} 0%, #1c1e2a 100%)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontFamily: '"Noto Sans SC", system-ui, sans-serif',
            }}
          >
            <div style={{ fontSize: 108, fontWeight: 900 }}>{[...label][0] ?? '?'}</div>
            <div style={{ fontSize: 28, fontWeight: 700, opacity: 0.9, marginTop: 12 }}>{label}</div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
