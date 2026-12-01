// @ts-check
/**
 * 音源（SoundFont / DLS）解析：一处决定"用哪套音色"，别在谱子里四处写死路径。
 *
 * 查找顺序（第一个存在的就用）：
 *   1. `ANIM_MUSIC_FONT` / `--font`：显式指定（换音色、做 A/B 对照）
 *   2. `~/.dsh/anyaudio/fonts/*.sf2|sf3|dls`：AnyAudio 插件的共享音源库（装了插件就是同一个目录）
 *   3. `C:\\Windows\\System32\\drivers\\gm.dls`：Windows 自带 GM 波表 —— **兜底**，
 *      零下载能出声，但音色旧（1990 年代的 GM 集），正式交付别用它
 *
 * 为什么不在仓库里放音源：GeneralUser GS 的许可证允许随软件使用，但不允许再分发采样
 * （AnyAudio 的 fonts.js 记着这条边界），所以音源永远由本机自己装。
 */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

export const FONT_EXTS = ['.sf2', '.sf3', '.dls'];
export const SHARED_FONT_DIR = path.join(homedir(), '.dsh', 'anyaudio', 'fonts');
export const WINDOWS_GM_DLS = 'C:\\Windows\\System32\\drivers\\gm.dls';

/** 目录里第一个音源（按文件名排序，稳定）。 */
export function firstFontIn(dir) {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir)
    .filter((f) => FONT_EXTS.includes(path.extname(f).toLowerCase()))
    .sort();
  return files.length ? path.join(dir, files[0]) : null;
}

/**
 * @param {{ explicit?: string }} [opts]
 * @returns {{ file: string, kind: 'explicit'|'shared'|'windows-gm' }}
 */
export function resolveFont(opts = {}) {
  if (opts.explicit) {
    const p = path.resolve(opts.explicit);
    if (!existsSync(p)) throw new Error(`--font 指的音源不存在：${p}`);
    return { file: p, kind: 'explicit' };
  }
  const env = process.env.ANIM_MUSIC_FONT;
  if (env) {
    if (!existsSync(env)) throw new Error(`ANIM_MUSIC_FONT 指的音源不存在：${env}`);
    return { file: env, kind: 'explicit' };
  }
  const shared = firstFontIn(SHARED_FONT_DIR);
  if (shared) return { file: shared, kind: 'shared' };
  if (existsSync(WINDOWS_GM_DLS)) return { file: WINDOWS_GM_DLS, kind: 'windows-gm' };
  throw new Error(
    '没有音源。装一套 SoundFont 再跑：\n'
    + `  把 .sf2 / .sf3 / .dls 放进 ${SHARED_FONT_DIR}\n`
    + '  推荐 GeneralUser GS（32 MB，配乐够用）：https://github.com/mrbumpy409/GeneralUser-GS\n'
    + '  或者用 --font <文件> / ANIM_MUSIC_FONT 指一个已有的。',
  );
}
