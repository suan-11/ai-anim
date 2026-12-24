// @ts-check
/**
 * 预览、HTML 打包、离线自查和 Remotion 共用配置里的音轨优先级。
 * 分析优先用配乐，播放优先用混音。这里不检查文件是否存在，配乐缺席时仍可用已保存的拍点。
 * @param {any} audio
 */
export function normalizeAudio(audio) {
  /** @param {any} v */
  const s = (v) => (typeof v === 'string' && v ? v : null);
  if (!audio) return { music: null, vo: null, mix: null, analysis: null, packaging: null, split: false };
  if (typeof audio === 'string') {
    return { music: null, vo: null, mix: audio, analysis: audio, packaging: audio, split: false };
  }
  const music = s(audio.music), vo = s(audio.vo), mix = s(audio.mix);
  const analysis = music ?? mix ?? vo;
  const packaging = mix ?? music ?? vo;
  return { music, vo, mix, analysis, packaging, split: true };
}

/**
 * 依次查任务指定的表、分析音轨旁的同名表，以及 anim analyze 默认写入的 audio/ 目录。
 * @param {{analysis?: string, audio?: any}} spec
 * @returns {string[]}
 */
export function analysisPaths(spec) {
  const paths = new Set();
  if (typeof spec.analysis === 'string' && spec.analysis) paths.add(spec.analysis);
  const track = normalizeAudio(spec.audio).analysis;
  if (track) {
    const stem = track.replace(/\\/g, '/').replace(/^\.\//, '').replace(/[?#].*$/, '').replace(/\.[^./]+$/, '');
    paths.add(stem + '.analysis.json');
    paths.add('audio/' + stem.slice(stem.lastIndexOf('/') + 1) + '.analysis.json');
  }
  return [...paths];
}
