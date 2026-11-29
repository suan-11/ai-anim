// Children of the City —— 时间线骨架：只有段长与卡点，画面全部为占位卡（placeholder）。
// 数据来源：tasks/children-of-the-city/audio/track.analysis.json（BPM 119，小节 2.017s）
//           与 lyrics（行级时间）推出的空档；改画面时替换 placeholder，不要改这里的段长。
export default {
  title: 'Children of the City',
  width: 1920, height: 1080, fps: 60,
  audio: './audio/track.mp3',
  duration: 233.95,
  timeline: [
    { type: 'placeholder', id: 's01-intro', at: 0.0, dur: 18.61, subject: 'intro', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's02-verse', at: 18.61, dur: 50.42, subject: 'verse · L01–L19', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's03-instrumental', at: 69.03, dur: 4.04, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's04-verse', at: 73.07, dur: 10.08, subject: 'verse · L20–L22', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's05-instrumental', at: 83.15, dur: 10.09, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's06-verse', at: 93.24, dur: 42.35, subject: 'verse · L23–L35', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's07-instrumental', at: 135.59, dur: 2.02, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's08-verse', at: 137.61, dur: 22.18, subject: 'verse · L36–L42', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's09-instrumental', at: 159.79, dur: 6.05, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's10-verse', at: 165.84, dur: 14.12, subject: 'verse · L43–L46', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's11-instrumental', at: 179.96, dur: 10.08, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's12-verse', at: 190.04, dur: 4.04, subject: 'verse · L47–L47', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's13-instrumental', at: 194.08, dur: 2.01, subject: '间奏', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's14-verse', at: 196.09, dur: 32.27, subject: 'verse · L48–L55', onscreen: '', motion: '', ref: '' },
    { type: 'placeholder', id: 's15-outro', at: 228.36, dur: 5.59, subject: '尾奏', onscreen: '', motion: '', ref: '' },
  ],
};
