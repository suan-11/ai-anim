import React from 'react';
import { AbsoluteFill, interpolate, spring } from 'remotion';
import { safeFadeInOut } from '../compiler/timing.mjs';
import type { CompiledTheater, CustomTheaterRegistry, PropState, WorldSnapshot } from '../types';
import { getBuiltInProp } from './props';

type OverlayLayerProps = {
  taskId: string;
  compiled: CompiledTheater;
  world: WorldSnapshot;
  globalFrame: number;
  fps: number;
  width: number;
  height: number;
  customRegistry?: CustomTheaterRegistry;
};

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const OverlayLayer: React.FC<OverlayLayerProps> = ({
  taskId,
  compiled,
  world,
  globalFrame,
  fps,
  width,
  height,
  customRegistry,
}) => {
  const propsList = Object.values(world.props ?? {}) as PropState[];
  const hud = world.hud;
  const isChapterActive = Boolean(
    world.chapter && globalFrame >= world.chapter.startFrame && globalFrame < world.chapter.endFrame,
  );
  const isCutInActive = Boolean(
    world.cutIn && globalFrame >= world.cutIn.startFrame && globalFrame < world.cutIn.endFrame,
  );
  const isCaptionActive = Boolean(
    world.caption && globalFrame >= world.caption.startFrame && globalFrame < world.caption.endFrame,
  );

  let displayCountdown = hud?.countdownSec ?? 0;
  let showSkipModal = false;
  if (hud?.skipOverlay && globalFrame >= hud.skipOverlay.startFrame && globalFrame < hud.skipOverlay.endFrame) {
    showSkipModal = true;
    const p = interpolate(
      globalFrame,
      [hud.skipOverlay.startFrame, hud.skipOverlay.endFrame],
      [0, 1],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
    displayCountdown = hud.skipOverlay.fromSec + (hud.skipOverlay.toSec - hud.skipOverlay.fromSec) * p;
  }

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {/* Persistent Top HUD Bar */}
      {hud?.visible && !isChapterActive ? (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 44,
            background: 'rgba(18, 19, 24, 0.92)',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 36,
            color: '#e5e7eb',
            fontFamily: '"IBM Plex Mono", "JetBrains Mono", monospace',
            fontSize: 15,
            zIndex: 20,
          }}
        >
          <span>
            <span style={{ color: '#9ca3af', marginRight: 8 }}>剩余时间</span>
            <strong style={{ color: '#f9fafb', fontSize: 18 }}>{formatClock(displayCountdown)}</strong>
          </span>
          <span>
            <span style={{ color: '#9ca3af', marginRight: 8 }}>性能</span>
            <strong style={{ color: '#f59e0b' }}>{hud.perf}</strong>
          </span>
          <span>
            <span style={{ color: '#9ca3af', marginRight: 8 }}>代码量</span>
            <strong style={{ color: '#f9fafb' }}>
              {hud.lines.toLocaleString('en-US')} 行
            </strong>
            <span style={{ color: '#6b7280' }}> / Linux {hud.targetLines.toLocaleString('en-US')} 行</span>
          </span>
        </div>
      ) : null}

      {/* Fast-forward ×3600 modal */}
      {showSkipModal && hud?.skipOverlay ? (
        <AbsoluteFill
          style={{
            background: 'rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 35,
          }}
        >
          <div
            style={{
              background: 'rgba(16, 17, 22, 0.94)',
              border: '2px solid rgba(255,255,255,0.2)',
              borderRadius: 20,
              padding: '22px 44px',
              color: '#ffffff',
              fontSize: 48,
              fontWeight: 900,
              fontFamily: '"IBM Plex Mono", monospace',
              letterSpacing: 2,
              boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            }}
          >
            ⏩ {hud.skipOverlay.label}
          </div>
        </AbsoluteFill>
      ) : null}

      {/* Built-in & Custom Escape-Hatch Props */}
      {!isChapterActive && !isCutInActive
        ? propsList.map((prop) => {
            const Comp = prop.custom
              ? customRegistry?.props?.[prop.custom] ?? null
              : prop.kind
                ? getBuiltInProp(prop.kind)
                : null;
            if (!Comp) return null;
            return (
              <Comp
                key={prop.id}
                taskId={taskId}
                prop={prop}
                globalFrame={globalFrame}
                fps={fps}
                width={width}
                height={height}
                compiled={compiled}
              />
            );
          })
        : null}

      {/* Diagonal Full-Screen Cut-In Card */}
      {isCutInActive && world.cutIn ? (() => {
        const CutInComp = getBuiltInProp('__cutIn');
        if (CutInComp) {
          return (
            <CutInComp
              taskId={taskId}
              prop={{
                id: '__cutIn',
                kind: '__cutIn',
                custom: null,
                props: world.cutIn,
                shownAtFrame: world.cutIn.startFrame,
                durFrames: Math.max(1, world.cutIn.endFrame - world.cutIn.startFrame),
              }}
              globalFrame={globalFrame}
              fps={fps}
              width={width}
              height={height}
              compiled={compiled}
            />
          );
        }
        const localF = globalFrame - world.cutIn.startFrame;
        const spr = spring({ frame: localF, fps, config: { damping: 14, stiffness: 180 } });
        return (
          <AbsoluteFill
            style={{
              background: 'rgba(10, 12, 18, 0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 40,
            }}
          >
            <div
              style={{
                width: '115%',
                padding: '38px 0',
                background: world.cutIn.accentColor,
                transform: `rotate(-4deg) scale(${spr.toFixed(4)})`,
                textAlign: 'center',
                color: '#ffffff',
                fontSize: 72,
                fontWeight: 900,
                letterSpacing: 4,
                fontFamily: '"Noto Sans SC", system-ui, sans-serif',
                boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
              }}
            >
              {world.cutIn.label}
            </div>
          </AbsoluteFill>
        );
      })() : null}

      {/* Full-Black Chapter Title Card */}
      {isChapterActive && world.chapter ? (() => {
        const f = Math.max(0, globalFrame - world.chapter.startFrame);
        const dur = Math.max(1, world.chapter.endFrame - world.chapter.startFrame);
        const { fadeInEnd, fadeOutStart, canFade } = safeFadeInOut(dur, 8);
        const fadeIn = canFade
          ? interpolate(f, [0, fadeInEnd], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
          : 1;
        const fadeOut = canFade
          ? interpolate(f, [fadeOutStart, dur], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
          : 1;
        return (
          <AbsoluteFill
            style={{
              background: '#09090b',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: Math.min(fadeIn, fadeOut),
              zIndex: 50,
            }}
          >
            {world.chapter.kicker ? (
              <div
                style={{
                  color: '#d97745',
                  fontSize: 20,
                  fontWeight: 700,
                  letterSpacing: 6,
                  marginBottom: 14,
                  fontFamily: '"IBM Plex Mono", monospace',
                }}
              >
                {world.chapter.kicker}
              </div>
            ) : null}
            <div
              style={{
                color: '#f8fafc',
                fontSize: 64,
                fontWeight: 800,
                letterSpacing: 3,
                fontFamily: '"Noto Serif SC", "Songti SC", Georgia, serif',
              }}
            >
              {world.chapter.title}
            </div>
            {world.chapter.subtitle ? (
              <div style={{ color: '#9ca3af', fontSize: 22, marginTop: 14 }}>
                {world.chapter.subtitle}
              </div>
            ) : null}
          </AbsoluteFill>
        );
      })() : null}

      {/* Bottom Narrator Subtitle Bar */}
      {isCaptionActive && world.caption && !isChapterActive && !isCutInActive ? (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 30,
            transform: 'translateX(-50%)',
            background: 'rgba(15, 16, 22, 0.86)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: 10,
            padding: '10px 24px',
            color: '#f8fafc',
            fontSize: 24,
            fontWeight: 700,
            fontFamily: '"Noto Sans SC", "PingFang SC", system-ui, sans-serif',
            boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
            maxWidth: '82%',
            textAlign: 'center',
            zIndex: 45,
          }}
        >
          {world.caption.text}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
