// @ts-check
/**
 * Render high-CTR 4:3 (Bilibili homepage feed) and 16:9 (detail/multi-platform)
 * covers for video-qa-promo using Playwright Chrome + local studio typography.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT_DIR = path.join(ROOT, 'out', 'video-qa-promo');
mkdirSync(OUT_DIR, { recursive: true });

function fontDataUrl(relPath) {
  const buf = readFileSync(path.join(ROOT, 'public', 'fonts', relPath));
  return `data:font/woff2;base64,${buf.toString('base64')}`;
}

const ARCHIVO_URL = fontDataUrl('Archivo-var.woff2');
const PLEX_REG_URL = fontDataUrl('IBMPlexMono-Regular.woff2');
const PLEX_SEMI_URL = fontDataUrl('IBMPlexMono-SemiBold.woff2');

const COMMON_CSS = `
@font-face {
  font-family: 'Archivo';
  src: url('${ARCHIVO_URL}') format('woff2');
  font-weight: 100 900;
}
@font-face {
  font-family: 'IBM Plex Mono';
  src: url('${PLEX_REG_URL}') format('woff2');
  font-weight: 400;
}
@font-face {
  font-family: 'IBM Plex Mono';
  src: url('${PLEX_SEMI_URL}') format('woff2');
  font-weight: 600;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #080B10;
  color: #F4F6F9;
  font-family: 'Archivo', 'Noto Sans SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
}
.canvas {
  position: relative;
  width: 100%;
  height: 100%;
  background:
    radial-gradient(ellipse 56% 52% at 22% 68%, rgba(255, 59, 48, 0.22), transparent 72%),
    radial-gradient(ellipse 52% 48% at 80% 62%, rgba(25, 195, 125, 0.20), transparent 72%),
    radial-gradient(ellipse 60% 35% at 50% 0%, rgba(159, 232, 255, 0.11), transparent 70%),
    linear-gradient(180deg, #0B0F16 0%, #070A0F 100%);
}
.grid-bg {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 88% 82% at 50% 45%, #000 35%, transparent 100%);
}
.filmstrip {
  display: flex;
  align-items: center;
  gap: 18px;
  height: 54px;
  padding: 0 18px;
  border-radius: 10px;
  background: rgba(15, 20, 28, 0.92);
  border: 1.5px solid rgba(159, 232, 255, 0.22);
  position: relative;
  overflow: hidden;
}
.sprockets {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  position: relative;
  height: 36px;
}
.sprocket {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  height: 34px;
  width: 14px;
}
.hole {
  width: 10px;
  height: 5px;
  border-radius: 1.5px;
  background: rgba(159, 232, 255, 0.22);
}
.bar {
  width: 4px;
  border-radius: 2px;
  background: rgba(159, 232, 255, 0.55);
}
.playhead {
  position: absolute;
  left: 34%;
  top: -8px;
  bottom: -8px;
  width: 3px;
  background: #FF3B30;
  box-shadow: 0 0 14px rgba(255, 59, 48, 0.95);
}
.playhead::before {
  content: '';
  position: absolute;
  top: 0;
  left: -6px;
  border-left: 7.5px solid transparent;
  border-right: 7.5px solid transparent;
  border-top: 10px solid #FF3B30;
}
.meta-pill {
  font-family: 'IBM Plex Mono', 'Noto Sans SC', monospace;
  font-weight: 600;
  font-size: 20px;
  padding: 8px 16px;
  border-radius: 8px;
  white-space: nowrap;
  letter-spacing: 0.02em;
}
.pill-cyan {
  color: #9FE8FF;
  background: rgba(159, 232, 255, 0.12);
  border: 1.5px solid rgba(159, 232, 255, 0.48);
}
.pill-green {
  color: #2EE59D;
  background: rgba(25, 195, 125, 0.14);
  border: 1.5px solid rgba(25, 195, 125, 0.55);
}
.pill-red {
  color: #FF5B52;
  background: rgba(255, 59, 48, 0.15);
  border: 1.5px solid rgba(255, 59, 48, 0.65);
}
.pill-amber {
  color: #FFC043;
  background: rgba(255, 176, 32, 0.14);
  border: 1.5px solid rgba(255, 176, 32, 0.58);
}
.card {
  position: relative;
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(20, 26, 36, 0.96) 0%, rgba(13, 17, 24, 0.98) 100%);
  overflow: hidden;
}
.card-ng {
  border: 2.5px solid rgba(255, 59, 48, 0.72);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.55), 0 0 42px rgba(255, 59, 48, 0.16);
}
.card-ng::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 5px;
  background: linear-gradient(90deg, #FF3B30, #FFB020);
}
.card-pass {
  border: 2.5px solid rgba(25, 195, 125, 0.75);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.55), 0 0 44px rgba(25, 195, 125, 0.16);
}
.card-pass::before {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 5px;
  background: linear-gradient(90deg, #19C37D, #9FE8FF);
}
.stamp {
  position: absolute;
  font-family: 'Archivo', 'Noto Sans SC', sans-serif;
  font-weight: 900;
  letter-spacing: 0.06em;
  border-radius: 14px;
  text-transform: uppercase;
  pointer-events: none;
}
.stamp-ng {
  color: #FF453A;
  border: 5px solid #FF453A;
  background: rgba(14, 8, 10, 0.88);
  box-shadow: 0 0 32px rgba(255, 59, 48, 0.45), inset 0 0 18px rgba(255, 59, 48, 0.22);
}
.stamp-pass {
  color: #2EE59D;
  border: 5px solid #2EE59D;
  background: rgba(8, 18, 14, 0.88);
  box-shadow: 0 0 32px rgba(25, 195, 125, 0.42), inset 0 0 18px rgba(25, 195, 125, 0.2);
}
`;

function makeSprockets(count) {
  const heights = [6, 14, 10, 18, 8, 15, 20, 11, 7, 17, 13, 19, 9, 14, 16, 8];
  return Array.from({ length: count }, (_, i) => {
    const h = heights[i % heights.length];
    return `<div class="sprocket"><div class="hole"></div><div class="bar" style="height:${h}px"></div><div class="hole"></div></div>`;
  }).join('');
}

const HTML_4X3 = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
${COMMON_CSS}
.wrap {
  position: relative;
  z-index: 2;
  width: 1600px;
  height: 1200px;
  padding: 44px 68px 185px 68px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.hero {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.eyebrow-row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.eyebrow-engines {
  font-family: 'IBM Plex Mono', 'Noto Sans SC', monospace;
  font-size: 24px;
  font-weight: 600;
  color: #9FB0C3;
  letter-spacing: 0.02em;
}
.headline {
  font-weight: 900;
  line-height: 1.07;
  letter-spacing: -0.015em;
  text-shadow: 0 10px 34px rgba(0,0,0,0.6);
}
.hl-1 {
  font-size: 132px;
  color: #F6F8FB;
}
.hl-green {
  color: #2EE59D;
  text-shadow: 0 0 36px rgba(46, 229, 157, 0.45);
}
.hl-2 {
  font-size: 150px;
  color: #F6F8FB;
}
.hl-red {
  color: #FF453A;
  text-shadow: 0 0 40px rgba(255, 59, 48, 0.55);
  position: relative;
  display: inline-block;
}
.hl-red::after {
  content: '';
  position: absolute;
  left: -4px; right: -4px; bottom: 8px;
  height: 12px;
  border-radius: 6px;
  background: rgba(255, 59, 48, 0.42);
  z-index: -1;
}
.stage {
  display: grid;
  grid-template-columns: 1fr 76px 1fr;
  align-items: stretch;
  gap: 0;
  height: 452px;
}
.card-inner {
  padding: 28px 30px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  border-bottom: 1.5px solid rgba(255,255,255,0.08);
}
.card-title {
  font-family: 'IBM Plex Mono', 'Noto Sans SC', monospace;
  font-size: 30px;
  font-weight: 700;
}
.rows {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 14px;
  flex: 1;
  justify-content: center;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-radius: 12px;
  background: rgba(255,255,255,0.045);
  border: 1.5px solid rgba(255,255,255,0.08);
}
.row-ng {
  border-color: rgba(255, 59, 48, 0.35);
  background: rgba(255, 59, 48, 0.08);
}
.row-amber {
  border-color: rgba(255, 176, 32, 0.35);
  background: rgba(255, 176, 32, 0.08);
}
.row-pass {
  border-color: rgba(25, 195, 125, 0.32);
  background: rgba(25, 195, 125, 0.08);
}
.row-label {
  font-size: 33px;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 12px;
}
.dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  flex-shrink: 0;
}
.row-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 20px;
  font-weight: 700;
  padding: 5px 11px;
  border-radius: 7px;
}
.bridge {
  display: flex;
  align-items: center;
  justify-content: center;
}
.arrow-badge {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: rgba(159, 232, 255, 0.14);
  border: 2.5px solid #9FE8FF;
  color: #9FE8FF;
  font-size: 34px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 28px rgba(159, 232, 255, 0.38);
}
.stamp-ng {
  right: 22px;
  bottom: 24px;
  font-size: 48px;
  padding: 8px 22px;
  transform: rotate(-9deg);
}
.stamp-pass {
  right: 22px;
  bottom: 24px;
  font-size: 42px;
  padding: 8px 20px;
  transform: rotate(-7deg);
}
.safe-wave {
  position: absolute;
  left: 68px;
  right: 68px;
  bottom: 52px;
  height: 60px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  opacity: 0.18;
  pointer-events: none;
}
.safe-wave span {
  width: 6px;
  border-radius: 3px;
  background: #9FE8FF;
}
</style></head>
<body>
<div class="canvas">
  <div class="grid-bg"></div>
  <div class="wrap">
    <div class="filmstrip">
      <div class="sprockets">
        ${makeSprockets(34)}
        <div class="playhead"></div>
      </div>
      <div class="meta-pill pill-cyan">video-qa-mcp v0.3</div>
      <div class="meta-pill pill-green">MIT 开源 · 0 依赖</div>
    </div>

    <div class="hero">
      <div class="eyebrow-row">
        <span class="meta-pill pill-amber" style="font-size:23px;padding:7px 16px;">出厂前最后一道门禁</span>
        <span class="eyebrow-engines">Remotion · Manim · HyperFrames · raea 通用</span>
      </div>
      <div class="headline hl-1">AI 渲染 <span class="hl-green">100% ✓</span></div>
      <div class="headline hl-2">全被门禁<span class="hl-red">拦下!</span></div>
    </div>

    <div class="stage">
      <div class="card card-ng">
        <div class="card-inner">
          <div class="card-head">
            <div class="card-title" style="color:#9FE8FF;">draft.mp4</div>
            <div class="meta-pill pill-red" style="font-size:21px;padding:6px 14px;">QA GATE: 0/6</div>
          </div>
          <div class="rows">
            <div class="row row-ng">
              <div class="row-label"><span class="dot" style="background:#FF453A;"></span><span>中段黑场 0.5s</span></div>
              <div class="row-tag pill-red">FLOOR</div>
            </div>
            <div class="row row-ng">
              <div class="row-label"><span class="dot" style="background:#FF453A;"></span><span>99% 数字未核实</span></div>
              <div class="row-tag pill-red">FACTS</div>
            </div>
            <div class="row row-amber">
              <div class="row-label"><span class="dot" style="background:#FFC043;"></span><span>切点错拍 192ms</span></div>
              <div class="row-tag pill-amber">RHYTHM</div>
            </div>
          </div>
        </div>
        <div class="stamp stamp-ng">NG 拦截</div>
      </div>

      <div class="bridge">
        <div class="arrow-badge">→</div>
      </div>

      <div class="card card-pass">
        <div class="card-inner">
          <div class="card-head">
            <div class="card-title" style="color:#2EE59D;">video-qa-mcp</div>
            <div class="meta-pill pill-cyan" style="font-size:21px;padding:6px 14px;">59.8 kB</div>
          </div>
          <div class="rows">
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>5 个 MCP 质检探针</span></div>
            </div>
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>FACTS.md 真值对账</span></div>
            </div>
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>双阶段隔离盲审</span></div>
            </div>
          </div>
        </div>
        <div class="stamp stamp-pass">GATE PASS</div>
      </div>
    </div>
  </div>
  <div class="safe-wave">
    ${Array.from({ length: 72 }, (_, i) => `<span style="height:${10 + Math.round(Math.abs(Math.sin(i * 0.45)) * 42)}px"></span>`).join('')}
  </div>
</div>
</body>
</html>`;

const HTML_16X9 = `<!doctype html>
<html>
<head><meta charset="utf-8"><style>
${COMMON_CSS}
.wrap {
  position: relative;
  z-index: 2;
  width: 1920px;
  height: 1080px;
  padding: 42px 72px 64px 72px;
  display: flex;
  flex-direction: column;
  gap: 34px;
}
.main {
  flex: 1;
  display: grid;
  grid-template-columns: 1.06fr 0.94fr;
  gap: 54px;
  align-items: center;
}
.left {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.badges {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.headline {
  font-weight: 900;
  line-height: 1.08;
  letter-spacing: -0.015em;
  text-shadow: 0 12px 38px rgba(0,0,0,0.62);
}
.hl-1 { font-size: 108px; color: #F6F8FB; white-space: nowrap; }
.hl-2 { font-size: 120px; color: #F6F8FB; white-space: nowrap; }
.hl-green { color: #2EE59D; text-shadow: 0 0 36px rgba(46, 229, 157, 0.45); }
.hl-red {
  color: #FF453A;
  text-shadow: 0 0 40px rgba(255, 59, 48, 0.55);
  position: relative;
  display: inline-block;
}
.hl-red::after {
  content: '';
  position: absolute;
  left: -4px; right: -4px; bottom: 8px;
  height: 12px;
  border-radius: 6px;
  background: rgba(255, 59, 48, 0.42);
  z-index: -1;
}
.sub {
  font-size: 36px;
  font-weight: 700;
  color: #C7D2DF;
  line-height: 1.35;
}
.engines {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.eng {
  font-family: 'IBM Plex Mono', 'Noto Sans SC', monospace;
  font-size: 21px;
  font-weight: 600;
  color: #9FB0C3;
  padding: 8px 16px;
  border-radius: 9px;
  background: rgba(255,255,255,0.045);
  border: 1.5px solid rgba(255,255,255,0.12);
}
.cmd {
  margin-top: 8px;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  padding: 18px 26px;
  border-radius: 14px;
  background: rgba(13, 18, 26, 0.94);
  border: 2px solid rgba(159, 232, 255, 0.45);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 27px;
  font-weight: 600;
  color: #F4F6F9;
  width: fit-content;
  box-shadow: 0 12px 34px rgba(0,0,0,0.45);
}
.right {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.panel-inner {
  padding: 24px 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1.5px solid rgba(255,255,255,0.08);
}
.panel-title {
  font-family: 'IBM Plex Mono', 'Noto Sans SC', monospace;
  font-size: 26px;
  font-weight: 700;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 18px;
  border-radius: 11px;
  border: 1.5px solid rgba(255,255,255,0.08);
}
.row-ng { border-color: rgba(255, 59, 48, 0.35); background: rgba(255, 59, 48, 0.08); }
.row-amber { border-color: rgba(255, 176, 32, 0.35); background: rgba(255, 176, 32, 0.08); }
.row-pass { border-color: rgba(25, 195, 125, 0.32); background: rgba(25, 195, 125, 0.08); }
.row-label {
  font-size: 29px;
  font-weight: 800;
  display: flex;
  align-items: center;
  gap: 12px;
}
.dot { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
.row-tag {
  font-family: 'IBM Plex Mono', monospace;
  font-size: 18px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 6px;
}
.gate-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 11px 22px;
  border-radius: 12px;
  background: rgba(159, 232, 255, 0.12);
  border: 2px solid rgba(159, 232, 255, 0.55);
  color: #9FE8FF;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 23px;
  font-weight: 700;
  box-shadow: 0 0 28px rgba(159, 232, 255, 0.22);
}
.stamp-ng {
  right: 22px;
  bottom: 20px;
  font-size: 44px;
  padding: 7px 20px;
  transform: rotate(-8deg);
}
.stamp-pass {
  right: 22px;
  bottom: 20px;
  font-size: 38px;
  padding: 7px 18px;
  transform: rotate(-6deg);
}
</style></head>
<body>
<div class="canvas">
  <div class="grid-bg"></div>
  <div class="wrap">
    <div class="filmstrip">
      <div class="sprockets">
        ${makeSprockets(42)}
        <div class="playhead"></div>
      </div>
      <div class="meta-pill pill-cyan">video-qa-mcp v0.3.0</div>
      <div class="meta-pill pill-green">59.8 kB · 0 依赖 · MIT</div>
    </div>

    <div class="main">
      <div class="left">
        <div class="badges">
          <span class="meta-pill pill-amber" style="font-size:22px;">出厂前最后一道质检门禁</span>
          <span class="meta-pill pill-cyan" style="font-size:22px;">MCP + CLI 双形态</span>
        </div>

        <div>
          <div class="headline hl-1">AI 渲染 <span class="hl-green">100% ✓</span></div>
          <div class="headline hl-2">全被门禁<span class="hl-red">拦下!</span></div>
        </div>

        <div class="sub">卡住废片，放行好片 · 跨引擎自动抓黑场、假数字与错拍</div>

        <div class="engines">
          <span class="eng">Remotion</span>
          <span class="eng">Manim</span>
          <span class="eng">HyperFrames</span>
          <span class="eng">raea</span>
          <span class="eng">AI 视频通用</span>
        </div>

        <div class="cmd">
          <span style="color:#9FE8FF;">$</span>
          <span>npx @suan-11/video-qa-mcp@0.3.0</span>
        </div>
      </div>

      <div class="right">
        <div class="card card-ng">
          <div class="panel-inner">
            <div class="panel-head">
              <div class="panel-title" style="color:#9FE8FF;">draft.mp4 · RENDER 100%</div>
              <div class="meta-pill pill-red" style="font-size:19px;padding:5px 12px;">QA GATE: 0/6</div>
            </div>
            <div class="row row-ng">
              <div class="row-label"><span class="dot" style="background:#FF453A;"></span><span>中段黑场 0.5s</span></div>
              <div class="row-tag pill-red">FLOOR</div>
            </div>
            <div class="row row-ng">
              <div class="row-label"><span class="dot" style="background:#FF453A;"></span><span>99% 数字未核实</span></div>
              <div class="row-tag pill-red">FACTS.md</div>
            </div>
            <div class="row row-amber">
              <div class="row-label"><span class="dot" style="background:#FFC043;"></span><span>切点错拍 192ms</span></div>
              <div class="row-tag pill-amber">RHYTHM</div>
            </div>
          </div>
          <div class="stamp stamp-ng">NG 拦截</div>
        </div>

        <div class="gate-divider">▼ &nbsp; video-qa-mcp gate --strict &nbsp; ▼</div>

        <div class="card card-pass">
          <div class="panel-inner">
            <div class="panel-head">
              <div class="panel-title" style="color:#2EE59D;">5 MCP 工具 + 隔离盲审</div>
              <div class="meta-pill pill-green" style="font-size:19px;padding:5px 12px;">BILIBILI 安全区</div>
            </div>
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>单遍扫黑场 / 静帧 / 字幕重叠</span></div>
            </div>
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>跨引擎 FACTS.md 唯一真值核数</span></div>
            </div>
            <div class="row row-pass">
              <div class="row-label"><span style="color:#2EE59D;">✓</span><span>双阶段隔离盲审</span></div>
            </div>
          </div>
          <div class="stamp stamp-pass">GATE PASS</div>
        </div>
      </div>
    </div>
  </div>
</div>
</body>
</html>`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const spec of [
    { name: 'cover-4x3.png', width: 1600, height: 1200, html: HTML_4X3 },
    { name: 'cover-16x9.png', width: 1920, height: 1080, html: HTML_16X9 },
  ]) {
    const page = await browser.newPage({ viewport: { width: spec.width, height: spec.height }, deviceScaleFactor: 1 });
    await page.setContent(spec.html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const outPath = path.join(OUT_DIR, spec.name);
    await page.screenshot({ path: outPath, type: 'png' });
    await page.close();
    console.log(`✓ ${spec.name} (${spec.width}×${spec.height}) → ${outPath}`);
  }
} finally {
  await browser.close();
}
