import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import type { StageViewProps } from '../types';

export const CorridorView: React.FC<StageViewProps> = ({
  state,
  world,
  globalFrame,
  compiled,
}) => {
  const topOffset = world.hud?.visible ? 44 : 0;

  if (state.activeRoomId) {
    const room = (state.doors ?? []).find((d: any) => d.id === state.activeRoomId);
    return (
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 42%, ${room?.roomBg ?? '#272940'} 0%, #141521 100%)`,
          paddingTop: topOffset,
          fontFamily: '"Noto Sans SC", system-ui, sans-serif',
        }}
      >
        {/* Floor */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '22%',
            background: '#171724',
            borderTop: '4px solid rgba(255,255,255,0.08)',
          }}
        />
        {/* Room Sign */}
        <div
          style={{
            position: 'absolute',
            top: topOffset + 26,
            left: '50%',
            transform: 'translateX(-50%)',
            background: room?.badgeColor ?? '#2563eb',
            color: '#ffffff',
            padding: '6px 20px',
            borderRadius: 10,
            fontSize: 18,
            fontWeight: 800,
            boxShadow: '0 6px 18px rgba(0,0,0,0.4)',
          }}
        >
          {room?.label ?? state.activeRoomId} · 室内
        </div>
      </AbsoluteFill>
    );
  }

  const walkT = state.walking
    ? interpolate(
        globalFrame,
        [state.walkStartFrame, state.walkStartFrame + Math.max(1, state.walkDurFrames)],
        [0, 1],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.37, 0, 0.63, 1) },
      )
    : 1;

  const camWorldX = state.prevCameraWorldX + (state.cameraWorldX - state.prevCameraWorldX) * walkT;
  const worldOffsetX = compiled.width / 2 - camWorldX;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: state.wallColor ?? '#2d2b40',
        backgroundImage:
          'repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 26px, transparent 26px, transparent 52px)',
        backgroundPosition: `${Math.round(worldOffsetX)}px 0px`,
        paddingTop: topOffset,
        overflow: 'hidden',
        fontFamily: '"Noto Sans SC", system-ui, sans-serif',
      }}
    >
      {/* Floor & Baseboard */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '20%',
          backgroundColor: state.floorColor ?? '#1b1929',
          borderTop: '5px solid #3c3954',
        }}
      />

      {/* World-Space Corridor Doors & Framed Wall Art */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translateX(${worldOffsetX.toFixed(2)}px)`,
        }}
      >
        {(state.doors ?? []).map((door: any, idx: number) => {
          const openP = door.open
            ? interpolate(globalFrame, [door.openAtFrame, door.openAtFrame + 10], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              })
            : 0;

          const showKnock =
            state.knock
            && state.knock.doorId === door.id
            && globalFrame >= state.knock.startFrame
            && globalFrame < state.knock.endFrame;
          const knockBounce = showKnock ? Math.abs(Math.sin((globalFrame - state.knock.startFrame) * 0.7)) * -10 : 0;

          return (
            <React.Fragment key={door.id}>
              {/* Wall art to the right of each door */}
              <div
                style={{
                  position: 'absolute',
                  left: door.worldX + 260,
                  top: '30%',
                  width: 82,
                  height: 98,
                  background: '#222033',
                  border: '6px solid #594433',
                  borderRadius: 6,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 30,
                  boxShadow: '0 8px 18px rgba(0,0,0,0.4)',
                }}
              >
                {door.icon || '🖼'}
              </div>

              {/* Doorway Frame */}
              <div
                style={{
                  position: 'absolute',
                  left: door.worldX - 115,
                  bottom: '20%',
                  width: 230,
                  height: '56%',
                }}
              >
                {/* Nameplate badge */}
                <div
                  style={{
                    position: 'absolute',
                    top: -46,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: door.badgeColor,
                    color: '#ffffff',
                    padding: '6px 18px',
                    borderRadius: 8,
                    fontSize: 18,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  }}
                >
                  {door.label}
                </div>

                {/* Warm interior opening */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(180deg, #fff4d6 0%, #e6cfa0 100%)',
                    border: '8px solid rgba(255,255,255,0.2)',
                    borderBottom: 'none',
                    borderRadius: '14px 14px 0 0',
                    boxShadow: door.open ? '0 0 40px rgba(255,235,170,0.35)' : '0 12px 28px rgba(0,0,0,0.45)',
                    overflow: 'hidden',
                  }}
                >
                  {/* Sliding / swinging door panel */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: door.color,
                      transformOrigin: 'left center',
                      transform: `scaleX(${(1 - openP * 0.88).toFixed(4)})`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      padding: 20,
                      boxSizing: 'border-box',
                    }}
                  >
                    <div
                      style={{
                        height: '42%',
                        border: '4px solid rgba(0,0,0,0.14)',
                        borderRadius: 8,
                      }}
                    />
                    <div
                      style={{
                        height: '42%',
                        border: '4px solid rgba(0,0,0,0.14)',
                        borderRadius: 8,
                      }}
                    />
                    {/* Doorknob */}
                    <div
                      style={{
                        position: 'absolute',
                        right: 16,
                        top: '50%',
                        width: 14,
                        height: 14,
                        borderRadius: 999,
                        backgroundColor: '#f59e0b',
                        border: '2px solid rgba(0,0,0,0.3)',
                      }}
                    />
                  </div>
                </div>

                {/* Knock sound comic text */}
                {showKnock ? (
                  <div
                    style={{
                      position: 'absolute',
                      top: '22%',
                      left: '16%',
                      fontSize: 32,
                      fontWeight: 900,
                      color: '#ffffff',
                      WebkitTextStroke: '2px #11131a',
                      textShadow: '0 4px 10px rgba(0,0,0,0.6)',
                      transform: `rotate(-8deg) translateY(${knockBounce.toFixed(1)}px)`,
                    }}
                  >
                    {state.knock.text}
                  </div>
                ) : null}

                {/* Subtle room number index on floor edge */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: -24,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: 12,
                    color: 'rgba(255,255,255,0.22)',
                    fontFamily: 'monospace',
                  }}
                >
                  0{idx + 1}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
