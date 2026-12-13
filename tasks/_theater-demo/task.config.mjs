// @ts-check
import { events } from './script.mjs';

export default {
  engine: 'theater',
  title: '72 小时重写 Linux · 小剧场引擎样片',
  width: 1280,
  height: 720,
  fps: 30,
  cast: {
    claude: {
      name: 'Claude',
      themeColor: '#e07a3f',
      defaultPose: 'idle',
      poses: {
        idle: './assets/chars/claude/idle.png',
        shocked: './assets/chars/claude/shocked.png',
        cry: './assets/chars/claude/cry.png',
      },
      voicePitch: 1.06,
    },
    doubao: {
      name: '豆包',
      themeColor: '#eab308',
      defaultPose: 'smug',
      poses: {
        smug: './assets/chars/doubao/smug.png',
      },
      voicePitch: 1.18,
    },
  },
  stages: {
    app: {
      kind: 'desktop-app',
      config: {
        appName: 'Claude',
        workspace: '~/projects/claude-os',
        branch: 'please-work',
        model: 'Opus 5.5',
        models: ['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5'],
        sidebar: ['重写 Linux', 'GitHub 怎么打开', '怎么退出 vim', '帮我写周报（要显得很忙）'],
      },
    },
    corridor: {
      kind: 'corridor',
      config: {
        actorId: 'claude',
        doors: [
          { id: 'chatgpt', label: 'ChatGPT', color: '#f3efe6', badgeColor: '#10a37f', icon: '🖼' },
          { id: 'gemini', label: 'Gemini +', color: '#5856d6', badgeColor: '#6d28d9', icon: '✨' },
          { id: 'doubao', label: '豆包', color: '#facc15', badgeColor: '#d97706', icon: '🫘' },
        ],
      },
    },
  },
  events,
};
