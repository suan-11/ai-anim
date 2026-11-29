// City Blue —— 时间线骨架：只有段长与卡点，画面全部为占位卡（placeholder）。
// 数据来源：tasks/city-blue/audio/track.analysis.json（BPM 204，小节 1.176s）
//           与 lyrics（行级时间）推出的空档；改画面时替换 placeholder，不要改这里的段长。
export default {
  title: 'City Blue',
  width: 1920, height: 1080, fps: 60,
  audio: './audio/track.m4a',
  duration: 189.376,
  timeline: [
    { type: 'placeholder', id: 's01-intro', at: 0.0, dur: 2.38, subject: 'intro', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's02-verse', at: 2.38, dur: 80.0, subject: 'verse · L01–L35', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's03-instrumental', at: 82.38, dur: 3.53, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's04-verse', at: 85.91, dur: 9.41, subject: 'verse · L36–L39', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's05-instrumental', at: 95.32, dur: 10.59, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's06-verse', at: 105.91, dur: 5.88, subject: 'verse · L40–L41', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's07-instrumental', at: 111.79, dur: 2.36, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's08-verse', at: 114.15, dur: 43.52, subject: 'verse · L42–L64', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's09-outro', at: 157.67, dur: 31.71, subject: '尾奏', onscreen: '', motion: '', ref: '' },
  ],
};
