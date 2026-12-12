// @ts-check
/**
 * video-qa-promo —— 《卡点》v2 宣传片任务配置（17 镜全手写 + RVC 音色）。
 */
import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import timing from './audio/timing.mjs';
import s01_hook from './scenes/s01_hook.js';
import s02_xray from './scenes/s02_xray.js';
import s03_static from './scenes/s03_static.js';
import s04_blackflash from './scenes/s04_blackflash.js';
import s05_fakenum from './scenes/s05_fakenum.js';
import s06_offbeat from './scenes/s06_offbeat.js';
import s07_gate from './scenes/s07_gate.js';
import s08_qa_video from './scenes/s08_qa_video.js';
import s09_qa_rhythm from './scenes/s09_qa_rhythm.js';
import s10_qa_captions from './scenes/s10_qa_captions.js';
import s11_qa_facts from './scenes/s11_qa_facts.js';
import s12_blind from './scenes/s12_blind.js';
import s13_govern from './scenes/s13_govern.js';
import s14_ci from './scenes/s14_ci.js';
import s15_rc1_gate from './scenes/s15_rc1_gate.js';
import s16_rc1_blind from './scenes/s16_rc1_blind.js';
import s17_cta from './scenes/s17_cta.js';

export const world = (ctx) => worldPass(ctx, { motif: 'flat', vignette: 0.18 });

const F = { x: 120, y: 174, w: 1680, h: 616 };

const SCENES_MAP = {
  s01_hook,
  s02_xray,
  s03_static,
  s04_blackflash,
  s05_fakenum,
  s06_offbeat,
  s07_gate,
  s08_qa_video,
  s09_qa_rhythm,
  s10_qa_captions,
  s11_qa_facts,
  s12_blind,
  s13_govern,
  s14_ci,
  s15_rc1_gate,
  s16_rc1_blind,
  s17_cta,
};

const STATES = {
  s01_hook: { from: ['black-canvas'], to: ['top-rail', 'six-draft-windows'], diff: ['position', 'shape', 'light'], relayTo: 'top-rail' },
  s02_xray: { from: ['six-draft-windows'], to: ['pip-before-clip', 'xray-annotations'], diff: ['position', 'light'], relayTo: 'top-rail' },
  s03_static: { from: ['xray-annotations'], to: ['static-span-card'], diff: ['shape', 'light'], relayTo: 'top-rail' },
  s04_blackflash: { from: ['static-span-card'], to: ['black-mid-film', 'waiver-pending'], diff: ['light', 'state'], relayTo: 'top-rail' },
  s05_fakenum: { from: ['black-mid-film'], to: ['unverified-99-bounce'], diff: ['position', 'light'], relayTo: 'top-rail' },
  s06_offbeat: { from: ['unverified-99-bounce'], to: ['off-beat-192ms'], diff: ['position', 'shape'], relayTo: 'top-rail' },
  s07_gate: { from: ['off-beat-192ms'], to: ['six-engines-gate'], diff: ['space', 'shape'], relayTo: 'top-rail' },
  s08_qa_video: { from: ['six-engines-gate'], to: ['single-pass-scan'], diff: ['light', 'shape'], relayTo: 'top-rail' },
  s09_qa_rhythm: { from: ['single-pass-scan'], to: ['beat-grid-snap'], diff: ['position', 'light'], relayTo: 'top-rail' },
  s10_qa_captions: { from: ['beat-grid-snap'], to: ['speech-band-align'], diff: ['shape', 'light'], relayTo: 'top-rail' },
  s11_qa_facts: { from: ['speech-band-align'], to: ['facts-ledger-verified'], diff: ['position', 'shape', 'light'], relayTo: 'top-rail' },
  s12_blind: { from: ['facts-ledger-verified'], to: ['sealed-blind-review'], diff: ['visibility', 'state'], relayTo: 'top-rail' },
  s13_govern: { from: ['sealed-blind-review'], to: ['three-tier-waiver'], diff: ['shape', 'state'], relayTo: 'top-rail' },
  s14_ci: { from: ['three-tier-waiver'], to: ['zero-dep-ci-pass'], diff: ['light', 'state'], relayTo: 'top-rail' },
  s15_rc1_gate: { from: ['zero-dep-ci-pass'], to: ['rc1-gate-dashboard'], diff: ['space', 'shape', 'light'], relayTo: 'top-rail' },
  s16_rc1_blind: { from: ['rc1-gate-dashboard'], to: ['rc1-blind-evidence'], diff: ['visibility', 'light'], relayTo: 'top-rail' },
  s17_cta: { from: ['rc1-blind-evidence'], to: ['cta-endcard'], diff: ['position', 'light'], relayTo: '' },
};

export default {
  title: '卡点：AI 视频出厂前的最后一道门禁',
  width: 1920,
  height: 1080,
  fps: 30,
  scale: 1,
  style: {
    name: 'flat',
    palette: {
      ink: '#0B0D10',
      ink2: '#13171D',
      graphite: '#2B323D',
      ash: '#8A9199',
      bone: '#F2F4F6',
      signal: '#FF3B30',
      ember: '#FFB020',
      acid: '#19C37D',
      cyan: '#9FE8FF',
    },
    grid: { pad: 120, captionBand: [820, 886], contentBottom: 806 },
    post: { bloom: 0.14, halation: 0, grain: 0.012, vignette: 0.22, ca: 0, shoulder: 0.96 },
  },
  captions: true,
  narration: './audio/narration.json',
  audio: {
    music: './audio/music.wav',
    vo: './audio/video-qa-promo-vo.mp3',
    mix: './audio/video-qa-promo-mix.mp3',
  },
  timeline: seq(
    timing.scenes.map((row) => {
      const sc = SCENES_MAP[row.id];
      const st = STATES[row.id];
      return cut(sc, {
        id: row.id,
        at: row.start,
        dur: row.slot,
        overlap: 0,
        handlesTransition: true,
        world: 'auto',
        focus: F,
        state: { from: st.from, to: st.to, diff: st.diff },
        relayTo: st.relayTo,
        params: { stretch: row.stretch, slot: row.slot, internal: row.internal },
      });
    }),
  ),
};
