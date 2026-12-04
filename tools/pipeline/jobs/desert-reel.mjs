// 三镜一条高原公路：黎明盐湖 → 正午公路 → 黄昏风暴。
// 同一批 prompt 出 SDXL 静帧（ai-anim 可用的 plate）与 H3 视频（拼成 reel）。
// mode: 'i2v' —— 每段视频从**自己那张静帧**起步，天空/地貌才对得上（t2v 三镜各自成片会像三个地方）。
export default {
  name: 'desert-reel',
  task: '_desert-reel',
  image: { width: 1344, height: 768, steps: 26, cfg: 6.5, negative: 'text, watermark, people, blurry, low contrast' },
  video: { mode: 'i2v', seconds: 5, steps: 4, megapixels: 0.4, aspect: '16:9 (Widescreen)' },
  clips: [
    {
      id: 'saltflat-dawn', seed: 91001,
      prompt: 'Wide cinematic shot of a salt flat at first light, thin water mirroring a distant volcano, pale pink and cold blue sky, subtle mist over the crust',
      motion: 'Very slow dolly forward, faint ripples moving across the mirror, mist drifting left',
    },
    {
      id: 'road-noon', seed: 91002,
      prompt: 'Wide cinematic shot of an empty two lane asphalt road crossing a high desert plateau, heat shimmer on the horizon, dry grass along the shoulder, harsh noon light',
      motion: 'Locked off camera with slight handheld drift, heat haze shimmering, dust blowing across the road',
    },
    {
      id: 'storm-dusk', seed: 91003,
      prompt: 'Wide cinematic shot of a storm front approaching over a desert plateau at dusk, dark shelf cloud, amber light under the edge, dust rising from the ground',
      motion: 'Slow push toward the storm, clouds rolling forward, dust streaming across the frame',
    },
  ],
};
