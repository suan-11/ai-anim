import { cut, seq } from '../../src/timeline.js';
import city from './scenes/city.js';

// The original section boundaries are subdivided at downbeats from track.analysis.json.
// Each camera angle picks up a shape or light from the preceding shot.
const shots = [
  [0, 'skyline', 'light', 'red window'],
  [8.53, 'approach', 'position', 'red window'],
  [18.61, 'routine', 'state', 'desk lamp'],
  [26.68, 'desk', 'state', 'white instruction strip'],
  [34.75, 'test', 'material', 'paper card'],
  [44.83, 'stamp', 'material', 'woven order'],
  [52.90, 'archive', 'position', 'paper card'],
  [60.97, 'persona', 'shape', 'red light'],
  [65.00, 'stars', 'light', 'red reflection'],
  [73.07, 'gutter', 'material', 'red reflection'],
  [83.15, 'train', 'position', 'blue rail light'],
  [93.24, 'route', 'topology', 'route line'],
  [103.32, 'coffee', 'material', 'steam'],
  [107.35, 'strings', 'shape', 'loose thread'],
  [113.40, 'loom', 'material', 'prescript thread'],
  [123.49, 'current', 'material', 'red thread'],
  [131.56, 'ribbon', 'shape', 'red ribbon'],
  [135.59, 'pulse', 'light', 'red ribbon'],
  [137.61, 'heart', 'material', 'mirror fragment'],
  [147.69, 'return', 'position', 'paper card'],
  [155.76, 'persona-reprise', 'material', 'portrait'],
  [159.79, 'crossing', 'position', 'red reflection'],
  [165.84, 'gutter-wide', 'material', 'red reflection'],
  [173.91, 'searchlight', 'light', 'cone of light'],
  [179.96, 'tower-entry', 'position', 'lobby light'],
  [190.04, 'empty-street', 'position', null],
];
const duration = 233.95;

export default {
  title: 'Children of the City',
  width: 1920, height: 1080, fps: 60,
  style: 'noir',
  audio: './audio/track.mp3',
  lyrics: './lyrics.json',
  duration,
  timeline: seq(shots.map(([at, id, diff, relayTo], index) => cut(city, {
    id,
    at,
    dur: (shots[index + 1]?.[0] ?? duration) - at,
    focus: 'center',
    params: { shot: id },
    state: { diff: [diff, 'light'] },
    relayTo,
    maxSamples: 1,
  }))),
};
