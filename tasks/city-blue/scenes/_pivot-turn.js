// @ts-check
import { Pass } from '../../../src/core/gl.js';

const TURN_FRAG = /* glsl */ `
uniform sampler2D outgoing;
uniform sampler2D incoming;
uniform float progress;
uniform float direction;
uniform float defocus;

vec2 panelUV(vec2 uv) {
  // 延伸构图边缘，避免旋转时露出纹理外的黑色三角。
  uv.x = 1.0 - abs(1.0 - mod(uv.x, 2.0));
  return vec2(uv.x, clamp(uv.y, 0.0, 1.0));
}

void main() {
  float turn = smoothstep(0.0, 1.0, progress);
  float angle = PI * turn * direction;
  vec2 pivot = vec2(0.5, -0.055);
  vec2 axes = vec2(res.x / res.y, 1.0);
  vec2 relative = (vUv - pivot) * axes;
  mat2 inverseTurn = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  float turnover = sin(PI * turn);
  float cover = 1.0 + 0.47 * turnover;
  vec2 q = (inverseTurn * relative) / (cover * axes);

  // 过中点时用天际线衔接，免得两段的暗色街面连成一整块。
  float framing = pivot.y + 0.215 * turnover;
  vec2 frontUV = panelUV(vec2(0.5 + q.x, q.y + framing));
  vec2 backUV = panelUV(vec2(0.5 - q.x, -q.y + framing));
  float side = smoothstep(-0.026, 0.026, q.y);
  vec3 front = texture(outgoing, frontUV).rgb;
  float blur = defocus * smoothstep(0.48, 0.94, vUv.y)
             * smoothstep(0.0, 0.13, progress) * (1.0 - smoothstep(0.17, 0.46, progress));
  if (blur > 0.001 && side > 0.0) {
    vec2 tap = vec2(9.0) * blur / RES_LOGICAL;
    front = 0.28 * front + 0.18 * (
      texture(outgoing, frontUV + vec2(tap.x, 0.0)).rgb + texture(outgoing, frontUV - vec2(tap.x, 0.0)).rgb
      + texture(outgoing, frontUV + vec2(0.0, tap.y)).rgb + texture(outgoing, frontUV - vec2(0.0, tap.y)).rgb);
  }
  // renderShot 经过 comp.draw，采样方向和当前帧的副本相反。
  vec3 back = texture(incoming, vec2(backUV.x, 1.0 - backUV.y)).rgb;
  vec3 col = mix(back, front, side);
  float seam = 1.0 - smoothstep(0.0, 0.029, abs(q.y));
  col = mix(col, max(col, vec3(0.017, 0.043, 0.075)), seam * 0.72);
  fragColor = vec4(col, 1.0);
}`;

/**
 * 围绕画框正下方转过 180°。先把场景渲入两张纹理，再把歌词叠到输出上。
 * outgoing 取当前画面的副本，incoming 取 ctx.renderShot 合成后的副本。
 * progress 为线性 0–1，direction 为 1 或 -1，defocus 为 1 时柔化开头的上半部。
 * @param {import('../../../src/core/gl.js').GL} gl
 */
export function makePivotTurn(gl) {
  return new Pass(gl, TURN_FRAG, {
    outgoing: { value: null }, incoming: { value: null },
    progress: 0, direction: 1, defocus: 0,
  }, { key: 'city_blue_turn', blend: false, jitter: false });
}
