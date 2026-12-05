import { seq, cut } from '../../src/timeline.js';
import { worldPass } from '../../src/kit/index.js';
import brief from './brief.mjs';
import { bench } from './scenes/bench.js';

const segmentDiff = {
  hook: ['position', 'focus'],
  signature: ['shape', 'visibility'],
  fan: ['position', 'material'],
  mechanism: ['position', 'focus'],
  close: ['position', 'shape', 'light'],
};

export const world = (ctx) => worldPass(ctx, { motif: 'auto', accent: ctx.P.brass });

export default {
  title: '沙尖还会对准这根针吗？',
  width: 960,
  height: 540,
  fps: 24,
  palette: {
    ink: '#203e42',
    bg: '#203e42',
    teal: '#2d5757',
    deep: '#163436',
    brass: '#c4a169',
    tray: '#b58f58',
    signal: '#fb4936',
    cream: '#eee0be',
    blade: '#c96d42',
    dust: '#f7d19a',
    ember: '#f78b42',
    ash: '#c5d3ca',
    sparkA: '#fbd197',
    sparkB: '#fe8756',
    bone: '#fff2d0',
    shadow: '#173638',
    hemiSky: '#ffefce',
    hemiGround: '#406269',
    sun: '#ffdfac',
    rim: '#caf1e5',
  },
  style: { name: 'noir', captions: { size: 26, bg: 0.44, hold: 0.06 }, post: { grain: 0, bloom: 0, vignette: 0.08 } },
  captions: true,
  narration: './audio/narration.json',
  audio: { music: './audio/music.mp3', vo: './audio/voice.mp3', mix: './audio/mix.mp3' },
  timeline: seq(brief.segments.map((s) => cut(bench(s.id, s.at), {
    dur: s.dur,
    maxSamples: 8,
    world: 'auto',
    focus: { x: 60, y: 145, w: 840, h: 338 },
    state: { diff: segmentDiff[s.id] },
    relayTo: s.relayTo,
  }))),
};
