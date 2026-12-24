import React from 'react';
import { AbsoluteFill, Easing, interpolate } from 'remotion';
import type { StageViewProps } from '../types';

function typeSlice(text: string, globalFrame: number, startFrame: number, typingFrames: number): string {
  const chars = [...text];
  if (typingFrames <= 0) return text;
  const elapsed = Math.max(0, globalFrame - startFrame);
  const count = Math.floor(
    interpolate(elapsed, [0, typingFrames], [0, chars.length], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  );
  return chars.slice(0, Math.max(1, count)).join('');
}

export const DesktopAppView: React.FC<StageViewProps> = ({
  state,
  world,
  globalFrame,
  compiled,
}) => {
  const topOffset = world.hud?.visible ? 44 : 0;
  const messages: any[] = state.messages ?? [];
  const visibleMessages = messages.slice(-6);

  const cur = state.cursor;
  const curT = cur?.visible
    ? interpolate(
        globalFrame,
        [cur.startFrame, cur.startFrame + Math.max(1, cur.durFrames)],
        [0, 1],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.25, 1, 0.5, 1) },
      )
    : 0;
  const curX = cur ? (cur.prevX + (cur.x - cur.prevX) * curT) * compiled.width : 0;
  const curY = cur ? (cur.prevY + (cur.y - cur.prevY) * curT) * compiled.height : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#1d1d21',
        color: '#e6e4de',
        fontFamily: '"Noto Sans SC", "PingFang SC", system-ui, sans-serif',
        paddingTop: topOffset,
        display: 'flex',
        flexDirection: 'row',
      }}
    >
      {/* Left Sidebar */}
      <div
        style={{
          width: '17%',
          minWidth: 210,
          backgroundColor: '#17171a',
          borderRight: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          flexDirection: 'column',
          padding: '18px 14px',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span style={{ color: '#e07a3f', fontSize: 22, fontWeight: 900 }}>✳</span>
          <span style={{ fontSize: 18, fontWeight: 700, color: '#f3f1ea' }}>{state.appName}</span>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 14,
            color: '#d8d6cf',
            marginBottom: 16,
          }}
        >
          + 新会话
        </div>

        <div style={{ fontSize: 12, color: '#7e7d78', marginBottom: 8, paddingLeft: 4 }}>最近</div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6, overflow: 'hidden' }}>
          {(state.sidebar ?? []).slice(0, 10).map((item: string, idx: number) => (
            <div
              key={`${idx}-${item}`}
              style={{
                padding: '8px 10px',
                borderRadius: 7,
                fontSize: 13,
                backgroundColor: idx === state.activeSidebarIndex ? 'rgba(224,122,63,0.18)' : 'transparent',
                color: idx === state.activeSidebarIndex ? '#f5efe6' : '#a8a69e',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {item}
            </div>
          ))}
        </div>

        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.08)',
            paddingTop: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
          }}
        >
          <span style={{ color: '#d8d6cf', fontWeight: 600 }}>{state.userLabel}</span>
          <span
            style={{
              background: 'rgba(224,122,63,0.22)',
              color: '#f2a46f',
              padding: '2px 8px',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {state.planBadge}
          </span>
        </div>
      </div>

      {/* Main Workspace Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative' }}>
        {/* Top Breadcrumb Bar */}
        <div
          style={{
            height: 48,
            borderBottom: '1px solid rgba(255,255,255,0.07)',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 14,
          }}
        >
          <strong style={{ color: '#f4f2ec' }}>{state.sessionTitle}</strong>
          <span
            style={{
              background: 'rgba(255,255,255,0.06)',
              padding: '3px 10px',
              borderRadius: 6,
              color: '#b5b3aa',
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: 13,
            }}
          >
            {state.workspace}
          </span>
          <span
            style={{
              background: 'rgba(224,122,63,0.15)',
              color: '#f09c67',
              padding: '3px 10px',
              borderRadius: 6,
              fontFamily: '"IBM Plex Mono", monospace',
              fontSize: 13,
            }}
          >
            ⎇ {state.branch}
          </span>
        </div>

        {/* Message Stream */}
        <div
          style={{
            flex: 1,
            padding: '22px 18% 24px 10%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: visibleMessages.length === 0 ? 'center' : 'flex-end',
            gap: 14,
            overflow: 'hidden',
          }}
        >
          {visibleMessages.length === 0 ? (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 42, fontWeight: 700, color: '#f3efe6', marginBottom: 10 }}>
                <span style={{ color: '#e07a3f', marginRight: 12 }}>✳</span>
                {state.greeting}
              </div>
              <div style={{ fontSize: 18, color: '#9c9a92' }}>{state.subGreeting}</div>
            </div>
          ) : (
            visibleMessages.map((m) => {
              if (m.kind === 'user') {
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: 'flex-end',
                      maxWidth: '76%',
                      background: '#2b2b31',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 14,
                      padding: '12px 18px',
                      fontSize: 18,
                      lineHeight: 1.5,
                      color: '#f5f4f0',
                    }}
                  >
                    {typeSlice(m.text, globalFrame, m.startFrame, m.typingFrames)}
                  </div>
                );
              }
              if (m.kind === 'assistant') {
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: 'flex-start',
                      maxWidth: '86%',
                      fontSize: 18,
                      lineHeight: 1.55,
                      color: '#eceae4',
                    }}
                  >
                    {m.badge ? (
                      <div style={{ fontSize: 13, color: '#f2a46f', fontWeight: 700, marginBottom: 4 }}>
                        {m.author} · {m.badge}
                      </div>
                    ) : null}
                    <div>{typeSlice(m.text, globalFrame, m.startFrame, m.typingFrames)}</div>
                  </div>
                );
              }
              if (m.kind === 'think') {
                return (
                  <div
                    key={m.id}
                    style={{
                      background: 'rgba(255,255,255,0.035)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 12,
                      padding: '12px 16px',
                      fontSize: 15,
                      color: '#a8a69e',
                    }}
                  >
                    <div style={{ color: '#c5c3ba', fontWeight: 600, marginBottom: 6 }}>▾ {m.title}</div>
                    {!m.collapsed
                      ? (m.lines ?? []).map((ln: string, li: number) => (
                          <div
                            key={li}
                            style={{
                              lineHeight: 1.55,
                              color: m.highlight && ln.includes(m.highlight) ? '#ff5c5c' : '#b2b0a8',
                              fontWeight: m.highlight && ln.includes(m.highlight) ? 800 : 400,
                              fontSize: m.highlight && ln.includes(m.highlight) ? 20 : 15,
                            }}
                          >
                            {ln}
                          </div>
                        ))
                      : null}
                  </div>
                );
              }
              if (m.kind === 'bash') {
                const isErr = m.status === 'error';
                const prog = m.progress
                  ? interpolate(globalFrame, [m.startFrame, m.startFrame + Math.max(1, m.frames)], [0, 100], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    })
                  : 100;
                return (
                  <div
                    key={m.id}
                    style={{
                      background: isErr ? '#2c1113' : '#14151a',
                      border: `1px solid ${isErr ? '#ff4d4f' : 'rgba(255,255,255,0.12)'}`,
                      borderRadius: 12,
                      overflow: 'hidden',
                      fontFamily: '"IBM Plex Mono", monospace',
                    }}
                  >
                    <div
                      style={{
                        padding: '8px 14px',
                        background: 'rgba(255,255,255,0.04)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 14,
                        color: '#d4d2ca',
                      }}
                    >
                      <span>$ Bash  {m.cmd}</span>
                      {m.retries > 0 ? <span style={{ color: '#ff6b6b', fontWeight: 700 }}>重启 ×{m.retries}</span> : null}
                    </div>
                    {m.banner ? (
                      <div
                        style={{
                          padding: '28px 16px',
                          textAlign: 'center',
                          fontSize: 38,
                          fontWeight: 900,
                          color: '#ff5252',
                          letterSpacing: 3,
                        }}
                      >
                        {m.banner}
                      </div>
                    ) : (
                      <div style={{ padding: '12px 14px', fontSize: 14, color: '#9de0ad', whiteSpace: 'pre-wrap' }}>
                        {m.output}
                        {m.progress ? (
                          <div style={{ marginTop: 8, height: 8, background: '#262833', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{ width: `${prog.toFixed(1)}%`, height: '100%', background: '#4ade80' }} />
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              }
              if (m.kind === 'diff') {
                return (
                  <div
                    key={m.id}
                    style={{
                      background: '#14151a',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: 12,
                      overflow: 'hidden',
                      fontFamily: '"IBM Plex Mono", monospace',
                      fontSize: 15,
                    }}
                  >
                    <div style={{ padding: '8px 14px', background: 'rgba(255,255,255,0.05)', color: '#d4d2ca' }}>
                      ✎ Edit  {m.file}
                    </div>
                    <div style={{ padding: '8px 0' }}>
                      {(m.lines ?? []).map((l: any, li: number) => (
                        <div
                          key={li}
                          style={{
                            padding: '3px 14px',
                            background:
                              l.kind === 'add'
                                ? 'rgba(34,197,94,0.2)'
                                : l.kind === 'del'
                                  ? 'rgba(239,68,68,0.2)'
                                  : 'transparent',
                            color: l.kind === 'add' ? '#86efac' : l.kind === 'del' ? '#fca5a5' : '#b8b6ae',
                          }}
                        >
                          {l.kind === 'add' ? '+ ' : l.kind === 'del' ? '- ' : '  '}
                          {l.text}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }
              if (m.kind === 'compact' || m.kind === 'systemPill') {
                return (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: 'center',
                      background: 'rgba(255,255,255,0.08)',
                      borderRadius: 999,
                      padding: '5px 16px',
                      fontSize: 13,
                      color: '#b8b6ae',
                    }}
                  >
                    {m.note ?? m.text}
                  </div>
                );
              }
              return null;
            })
          )}
        </div>

        {/* Bottom Input Bar */}
        <div style={{ padding: '0 18% 26px 10%', position: 'relative' }}>
          {state.modelMenuOpen ? (
            <div
              style={{
                position: 'absolute',
                right: '21%',
                bottom: 112,
                width: 220,
                background: '#26262c',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 12,
                padding: 8,
                boxShadow: '0 16px 40px rgba(0,0,0,0.55)',
                zIndex: 15,
              }}
            >
              {(state.models ?? []).map((mdl: string) => (
                <div
                  key={mdl}
                  style={{
                    padding: '9px 12px',
                    borderRadius: 8,
                    fontSize: 15,
                    background: mdl === state.model ? 'rgba(224,122,63,0.25)' : 'transparent',
                    color: mdl === state.model ? '#ffffff' : '#c8c6be',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>{mdl}</span>
                  {mdl === state.model ? <span style={{ color: '#e07a3f' }}>✓</span> : null}
                </div>
              ))}
            </div>
          ) : null}

          <div
            style={{
              background: '#27272c',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 16,
              padding: '14px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 16, color: '#8d8b84' }}>
              {state.inputDraft || '描述一个任务，或者问个问题'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span
                  style={{
                    background: state.autoAccept ? 'rgba(224,122,63,0.2)' : 'rgba(255,255,255,0.06)',
                    color: state.autoAccept ? '#f5a56f' : '#9c9a92',
                    borderRadius: 8,
                    padding: '4px 10px',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  ▸▸ 自动接受编辑
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 14, color: '#d4d2ca', fontWeight: 600 }}>{state.model} ⌄</span>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: '#e07a3f',
                    color: '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                  }}
                >
                  ↑
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Deterministic Virtual Cursor */}
      {cur?.visible ? (
        <div
          style={{
            position: 'absolute',
            left: curX,
            top: curY,
            pointerEvents: 'none',
            zIndex: 30,
          }}
        >
          {cur.clicking ? (
            <div
              style={{
                position: 'absolute',
                left: -18,
                top: -18,
                width: 36,
                height: 36,
                borderRadius: 999,
                border: '3px solid #f59e0b',
                opacity: interpolate(curT, [0, 1], [0.95, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
                transform: `scale(${interpolate(curT, [0, 1], [0.4, 1.5], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }).toFixed(3)})`,
              }}
            />
          ) : null}
          <svg width="24" height="28" viewBox="0 0 24 28">
            <path d="M2 2 L2 23 L8 18 L13 26 L16 24 L11 16 L19 16 Z" fill="#ffffff" stroke="#11131a" strokeWidth="2" />
          </svg>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
