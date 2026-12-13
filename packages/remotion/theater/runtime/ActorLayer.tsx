import React from 'react';
import { AbsoluteFill, Img, spring } from 'remotion';
import { resolveTaskAsset } from '../assets';
import { resolveCorridorActorPose } from '../stages/corridor.logic.mjs';
import type { ActorSpec, ActorState, CompiledTheater, WorldSnapshot } from '../types';

type ActorLayerProps = {
  taskId: string;
  compiled: CompiledTheater;
  world: WorldSnapshot;
  globalFrame: number;
  fps: number;
  width: number;
  height: number;
};

const EmoteBadge: React.FC<{ kind: string; frameOffset: number }> = ({ kind, frameOffset }) => {
  const bob = Math.sin(frameOffset * 0.35) * 4;
  if (kind === 'sweat') {
    return (
      <svg width="40" height="48" viewBox="0 0 40 48" style={{ transform: `translateY(${bob.toFixed(1)}px)` }}>
        <path d="M20 4 C20 4 34 22 34 32 A14 14 0 1 1 6 32 C6 22 20 4 20 4 Z" fill="#59b8ff" stroke="#ffffff" strokeWidth="3" />
        <ellipse cx="15" cy="29" rx="3" ry="6" fill="rgba(255,255,255,0.65)" />
      </svg>
    );
  }
  if (kind === 'angry') {
    return (
      <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: `scale(${(1 + Math.sin(frameOffset * 0.5) * 0.08).toFixed(3)})` }}>
        <path d="M12 6 C14 14 14 14 6 16 M32 6 C30 14 30 14 38 16 M12 38 C14 30 14 30 6 28 M32 38 C30 30 30 30 38 28" stroke="#ff4d4f" strokeWidth="5" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (kind === 'question') {
    return (
      <div
        style={{
          fontSize: 34,
          fontWeight: 900,
          color: '#ff9248',
          textShadow: '0 2px 6px rgba(0,0,0,0.7)',
          transform: `translateY(${bob.toFixed(1)}px)`,
          letterSpacing: 4,
        }}
      >
        ???
      </div>
    );
  }
  if (kind === 'mushroom') {
    return (
      <svg width="46" height="44" viewBox="0 0 46 44" style={{ transform: `translateY(${bob.toFixed(1)}px)` }}>
        <rect x="17" y="22" width="12" height="18" rx="4" fill="#f3e6d3" stroke="#5b3a29" strokeWidth="2.5" />
        <path d="M5 24 C5 10 41 10 41 24 Z" fill="#e85d3f" stroke="#5b3a29" strokeWidth="2.5" />
        <circle cx="16" cy="18" r="3.5" fill="#fff5e6" />
        <circle cx="29" cy="17" r="4" fill="#fff5e6" />
      </svg>
    );
  }
  return (
    <div
      style={{
        fontSize: 28,
        fontWeight: 800,
        color: '#ffd666',
        textShadow: '0 2px 6px rgba(0,0,0,0.65)',
        transform: `translateY(${bob.toFixed(1)}px)`,
      }}
    >
      ✦
    </div>
  );
};

const FallbackChibiSvg: React.FC<{ spec: ActorSpec; pose: string; size: number }> = ({ spec, pose, size }) => {
  const color = spec.themeColor || '#e07a3f';
  const initial = [...(spec.name || '?')][0] ?? '?';
  return (
    <svg width={size} height={Math.round(size * 1.18)} viewBox="0 0 220 260">
      <defs>
        <linearGradient id={`bg-${spec.name}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.95" />
          <stop offset="100%" stopColor="#1b1d26" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      {/* Body */}
      <path d="M55 155 C55 130 165 130 165 155 L178 238 C178 248 170 254 160 254 L60 254 C50 254 42 248 42 238 Z" fill={`url(#bg-${spec.name})`} stroke="#ffffff" strokeWidth="4" />
      {/* Head */}
      <circle cx="110" cy="88" r="62" fill="#fff6eb" stroke={color} strokeWidth="6" />
      {/* Hair bang accent */}
      <path d="M52 76 C60 24 160 24 168 76 C148 56 128 64 110 54 C92 64 72 56 52 76 Z" fill={color} />
      {/* Eyes by pose */}
      {pose === 'cry' || pose === 'shocked' ? (
        <>
          <circle cx="88" cy="96" r="7" fill="#232530" />
          <circle cx="132" cy="96" r="7" fill="#232530" />
          {pose === 'cry' ? (
            <>
              <rect x="83" y="104" width="10" height="24" rx="5" fill="#69c0ff" />
              <rect x="127" y="104" width="10" height="24" rx="5" fill="#69c0ff" />
            </>
          ) : null}
          <ellipse cx="110" cy="118" rx="9" ry="7" fill="#d9534f" />
        </>
      ) : pose === 'happy' || pose === 'smug' ? (
        <>
          <path d="M78 96 Q88 86 98 96" stroke="#232530" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M122 96 Q132 86 142 96" stroke="#232530" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <path d="M98 114 Q110 124 122 114" stroke="#232530" strokeWidth="4" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="88" cy="96" r="6.5" fill="#232530" />
          <circle cx="132" cy="96" r="6.5" fill="#232530" />
          <path d="M100 116 Q110 121 120 116" stroke="#232530" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        </>
      )}
      {/* Name & pose pill */}
      <rect x="34" y="182" width="152" height="32" rx="16" fill="rgba(16,18,24,0.88)" stroke={color} strokeWidth="2" />
      <text x="110" y="203" textAnchor="middle" fill="#ffffff" fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
        {spec.name || initial}
      </text>
      <rect x="52" y="220" width="116" height="24" rx="12" fill="rgba(255,255,255,0.16)" />
      <text x="110" y="237" textAnchor="middle" fill="#f5f5f5" fontSize="13" fontWeight="600" fontFamily="monospace">
        [{pose}]
      </text>
    </svg>
  );
};

export const ActorLayer: React.FC<ActorLayerProps> = ({
  taskId,
  compiled,
  world,
  globalFrame,
  fps,
  width,
  height,
}) => {
  const actors = Object.values(world.actors ?? {}) as ActorState[];
  const isChapterActive = Boolean(
    world.chapter && globalFrame >= world.chapter.startFrame && globalFrame < world.chapter.endFrame,
  );
  const isCutInActive = Boolean(
    world.cutIn && globalFrame >= world.cutIn.startFrame && globalFrame < world.cutIn.endFrame,
  );
  if (!actors.length || isChapterActive || isCutInActive) return null;

  const activeStageSpec = world.activeStageId ? compiled.stages[world.activeStageId] : null;
  const activeCorridorState =
    activeStageSpec?.kind === 'corridor' && world.activeStageId
      ? world.stageStates[world.activeStageId]
      : null;

  const baseSize = Math.round(height * 0.3);

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {actors.map((actor) => {
        const spec: ActorSpec = compiled.cast[actor.id] ?? {
          name: actor.id,
          themeColor: '#e07a3f',
          defaultPose: 'idle',
          poses: {},
        };

        const enterSpr = spring({
          frame: Math.max(0, globalFrame - actor.enteredAtFrame),
          fps,
          config: { damping: 14, stiffness: 180, mass: 0.7 },
        });

        const isSpeaking = Boolean(
          world.bubbles[actor.id]
          && globalFrame >= world.bubbles[actor.id].startFrame
          && globalFrame < world.bubbles[actor.id].startFrame + Math.max(1, world.bubbles[actor.id].typingFrames),
        );

        const corridorPose = activeCorridorState
          ? resolveCorridorActorPose(activeCorridorState, actor.id, globalFrame, { width, height })
          : null;

        // Breathing idle + speaking bob + walking bounce + fx modifiers
        const breathY = Math.sin(globalFrame * 0.11 + actor.id.length) * 3.5;
        const talkBob = isSpeaking ? Math.abs(Math.sin(globalFrame * 0.55)) * -7 : 0;
        const walkBob = corridorPose?.walking ? Math.abs(Math.sin(globalFrame * 0.65)) * -12 : 0;
        const fxBounce = actor.fx === 'bounce' ? Math.abs(Math.sin(globalFrame * 0.42)) * -14 : 0;
        const fxShakeX = actor.fx === 'shake' ? Math.sin(globalFrame * 1.8) * 6 : 0;
        const effFacing = corridorPose?.facing ?? actor.facing;
        const flipX = effFacing === 'right' ? -1 : 1;

        const poseRel = spec.poses?.[actor.pose] ?? spec.poses?.[spec.defaultPose];
        const imgUrl = resolveTaskAsset(taskId, poseRel);
        const drawSize = Math.round(baseSize * (actor.scale || 1));

        const px = (corridorPose?.screenX ?? actor.x) * width;
        const py = actor.y * height;

        return (
          <div
            key={actor.id}
            style={{
              position: 'absolute',
              left: px,
              top: py,
              transform: `translate(-50%, -50%) translate(${fxShakeX.toFixed(1)}px, ${(breathY + talkBob + walkBob + fxBounce).toFixed(1)}px) scale(${enterSpr.toFixed(4)})`,
              filter: actor.fx === 'petrify' ? 'grayscale(1) contrast(1.12) brightness(0.92)' : 'none',
            }}
          >
            {imgUrl ? (
              <Img
                src={imgUrl}
                style={{
                  width: drawSize,
                  height: 'auto',
                  display: 'block',
                  transform: `scaleX(${flipX})`,
                  filter: 'drop-shadow(0 8px 18px rgba(0,0,0,0.45))',
                }}
              />
            ) : (
              <FallbackChibiSvg spec={spec} pose={actor.pose} size={drawSize} />
            )}

            {actor.emote ? (
              <div
                style={{
                  position: 'absolute',
                  top: -26,
                  right: -12,
                }}
              >
                <EmoteBadge kind={actor.emote.kind} frameOffset={globalFrame - actor.emote.startFrame} />
              </div>
            ) : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
