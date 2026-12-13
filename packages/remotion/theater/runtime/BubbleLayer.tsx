import React from 'react';
import { AbsoluteFill, interpolate, spring } from 'remotion';
import type { BubbleState, CompiledTheater, WorldSnapshot } from '../types';

type BubbleLayerProps = {
  compiled: CompiledTheater;
  world: WorldSnapshot;
  globalFrame: number;
  fps: number;
  width: number;
  height: number;
};

export const BubbleLayer: React.FC<BubbleLayerProps> = ({
  compiled,
  world,
  globalFrame,
  fps,
  width,
  height,
}) => {
  const isChapterActive = Boolean(
    world.chapter && globalFrame >= world.chapter.startFrame && globalFrame < world.chapter.endFrame,
  );
  const isCutInActive = Boolean(
    world.cutIn && globalFrame >= world.cutIn.startFrame && globalFrame < world.cutIn.endFrame,
  );
  const bubbles = (Object.values(world.bubbles ?? {}) as BubbleState[]).filter(
    (b) => globalFrame >= b.startFrame && globalFrame < b.endFrame,
  );
  if (!bubbles.length || isChapterActive || isCutInActive) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {bubbles.map((b) => {
        const actor = world.actors[b.actor];
        const spec = compiled.cast[b.actor];
        const theme = spec?.themeColor ?? '#3b82f6';
        const chars = [...b.text];
        const elapsed = Math.max(0, globalFrame - b.startFrame);
        const visibleCount = b.typing && b.typingFrames > 0
          ? Math.max(
              1,
              Math.floor(
                interpolate(
                  elapsed,
                  [0, b.typingFrames],
                  [0, chars.length],
                  { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
                ),
              ),
            )
          : chars.length;

        const textSlice = chars.slice(0, visibleCount).join('');
        const pop = spring({
          frame: elapsed,
          fps,
          config: { damping: 16, stiffness: 220, mass: 0.6 },
        });

        // Position above actor, clamped cleanly inside viewport margins
        const anchorX = (actor?.x ?? 0.65) * width;
        const anchorY = (actor?.y ?? 0.72) * height - height * 0.22;
        const maxW = Math.min(540, Math.round(width * 0.42));
        const clampedLeft = Math.max(36 + maxW / 2, Math.min(width - 36 - maxW / 2, anchorX));
        const clampedTop = Math.max(96, Math.min(height - 220, anchorY));

        const isShout = b.style === 'shout';

        return (
          <div
            key={`${b.actor}-${b.startFrame}`}
            style={{
              position: 'absolute',
              left: clampedLeft,
              top: clampedTop,
              maxWidth: maxW,
              minWidth: 160,
              transform: `translate(-50%, -100%) scale(${pop.toFixed(4)})`,
              transformOrigin: 'bottom center',
              background: isShout ? '#fff5f0' : '#ffffff',
              color: '#171923',
              borderRadius: 16,
              border: `3px solid ${isShout ? '#ff4d4f' : theme}`,
              padding: '14px 20px',
              boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
              fontFamily: '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
              fontSize: isShout ? 26 : 22,
              fontWeight: isShout ? 800 : 600,
              lineHeight: 1.45,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {spec?.name ? (
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: theme,
                  marginBottom: 4,
                  letterSpacing: 0.5,
                }}
              >
                {spec.name}
              </div>
            ) : null}
            <div>{textSlice}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
