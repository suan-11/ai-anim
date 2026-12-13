// @ts-check
/**
 * Pure-JS state machine, duration estimator, and named anchor resolver for DesktopAppStage.
 */
import { registerStageLogic } from './registry.mjs';
import { estimateTextSec } from '../compiler/timing.mjs';

const ANCHORS = {
  sidebar: { x: 0.0, y: 0.06, w: 0.17, h: 0.94 },
  'sidebar:latest': { x: 0.0, y: 0.14, w: 0.17, h: 0.14 },
  hud: { x: 0.18, y: 0.0, w: 0.64, h: 0.08 },
  chat: { x: 0.2, y: 0.12, w: 0.58, h: 0.66 },
  'chat:latest': { x: 0.22, y: 0.5, w: 0.54, h: 0.26 },
  inputBar: { x: 0.22, y: 0.78, w: 0.56, h: 0.17 },
  modelButton: { x: 0.62, y: 0.86, w: 0.12, h: 0.07 },
  modelMenu: { x: 0.52, y: 0.62, w: 0.22, h: 0.24 },
  actorRight: { x: 0.78, y: 0.54, w: 0.2, h: 0.42 },
};

export const desktopAppLogic = {
  id: 'desktop-app',

  initialState(cfg = {}) {
    return {
      appName: cfg.appName ?? 'Claude',
      greeting: cfg.greeting ?? '晚上好，老板',
      subGreeting: cfg.subGreeting ?? '今天想让 Claude 帮你做点什么？',
      workspace: cfg.workspace ?? '~/projects/demo',
      branch: cfg.branch ?? 'main',
      sessionTitle: cfg.sessionTitle ?? '新会话',
      planBadge: cfg.planBadge ?? 'Max 20x',
      userLabel: cfg.userLabel ?? '老板',
      autoAccept: cfg.autoAccept !== false,
      model: cfg.model ?? 'Opus 5.5',
      models: Array.isArray(cfg.models) ? [...cfg.models] : ['Opus 5.5', 'Sonnet 5.5', 'Haiku 5.5'],
      modelMenuOpen: false,
      sidebar: Array.isArray(cfg.sidebar) ? [...cfg.sidebar] : ['新会话'],
      activeSidebarIndex: 0,
      inputDraft: '',
      messages: [],
      cursor: { visible: false, x: 0.5, y: 0.5, prevX: 0.5, prevY: 0.5, startFrame: 0, durFrames: 1, clicking: false },
    };
  },

  estimateDuration(event, pacing) {
    if (event.type === 'app.userMsg' || event.type === 'app.assistantMsg') {
      return estimateTextSec(event.text ?? '', pacing);
    }
    if (event.type === 'app.think') {
      const joined = Array.isArray(event.lines) ? event.lines.join('。') : String(event.text ?? '');
      return estimateTextSec(joined, pacing);
    }
    if (event.type === 'app.bash') return { totalSec: event.status === 'error' ? 1.8 : 1.3, typingSec: 0.6 };
    if (event.type === 'app.editDiff') return { totalSec: 1.6, typingSec: 0 };
    if (event.type === 'app.openMenu' || event.type === 'app.selectModel') return { totalSec: 0.6, typingSec: 0 };
    if (event.type === 'app.cursorMove') return { totalSec: 0.45, typingSec: 0 };
    if (event.type === 'app.cursorClick') return { totalSec: 0.35, typingSec: 0 };
    if (event.type === 'app.compact') return { totalSec: 1.2, typingSec: 0 };
    if (event.type === 'app.sidebarAdd') return { totalSec: 0.3, typingSec: 0 };
    if (event.type === 'app.approval') return { totalSec: 1.4, typingSec: 0 };
    return null;
  },

  reduce(state, action, ctx = {}) {
    if (!action || typeof action.type !== 'string' || !action.type.startsWith('app.')) {
      return state;
    }
    const startFrame = ctx.startFrame ?? 0;
    const frames = Math.max(1, ctx.frames ?? 1);
    const typingFrames = ctx.typingFrames ?? Math.round(frames * 0.7);
    const nextId = `msg_${state.messages.length}_${startFrame}`;

    switch (action.type) {
      case 'app.userMsg': {
        const msg = {
          id: nextId,
          kind: 'user',
          text: String(action.text ?? ''),
          startFrame,
          typingFrames,
        };
        return {
          ...state,
          sessionTitle: action.sessionTitle ?? state.sessionTitle,
          inputDraft: '',
          messages: [...state.messages, msg],
        };
      }

      case 'app.assistantMsg': {
        const msg = {
          id: nextId,
          kind: 'assistant',
          author: action.author ?? state.model,
          badge: action.badge ?? null,
          text: String(action.text ?? ''),
          startFrame,
          typingFrames,
        };
        return { ...state, messages: [...state.messages, msg] };
      }

      case 'app.think': {
        const msg = {
          id: nextId,
          kind: 'think',
          title: action.title ?? '思考中…',
          lines: Array.isArray(action.lines) ? [...action.lines] : [String(action.text ?? '')],
          highlight: action.highlight ?? null,
          collapsed: Boolean(action.collapsed),
          startFrame,
          frames,
        };
        return { ...state, messages: [...state.messages, msg] };
      }

      case 'app.bash': {
        const msg = {
          id: nextId,
          kind: 'bash',
          cmd: String(action.cmd ?? ''),
          output: String(action.output ?? ''),
          status: action.status ?? 'ok',
          banner: action.banner ?? null,
          retries: Number.isFinite(action.retries) ? Number(action.retries) : 0,
          progress: action.progress === true,
          startFrame,
          frames,
        };
        return {
          ...state,
          branch: action.branch ?? state.branch,
          messages: [...state.messages, msg],
        };
      }

      case 'app.editDiff': {
        const msg = {
          id: nextId,
          kind: 'diff',
          file: String(action.file ?? 'main.c'),
          lines: Array.isArray(action.lines) ? action.lines.map((l) => ({ ...l })) : [],
          startFrame,
          frames,
        };
        return { ...state, messages: [...state.messages, msg] };
      }

      case 'app.approval': {
        const msg = {
          id: nextId,
          kind: 'approval',
          title: action.title ?? '允许执行以下命令？',
          cmd: String(action.cmd ?? ''),
          autoAccepted: action.autoAccepted !== false,
          startFrame,
          frames,
        };
        return { ...state, messages: [...state.messages, msg] };
      }

      case 'app.compact': {
        const msg = {
          id: nextId,
          kind: 'compact',
          note: action.note ?? '对话已压缩',
          startFrame,
        };
        return {
          ...state,
          messages: [...state.messages, msg],
        };
      }

      case 'app.openMenu': {
        return { ...state, modelMenuOpen: action.open !== false };
      }

      case 'app.selectModel': {
        const model = String(action.model ?? state.model);
        const msg = action.announce !== false
          ? { id: nextId, kind: 'systemPill', text: `模型已切换为 ${model}`, startFrame }
          : null;
        return {
          ...state,
          model,
          modelMenuOpen: false,
          messages: msg ? [...state.messages, msg] : state.messages,
        };
      }

      case 'app.sidebarAdd': {
        const label = String(action.label ?? '新任务');
        return {
          ...state,
          sidebar: [label, ...state.sidebar],
          activeSidebarIndex: 0,
        };
      }

      case 'app.cursorMove': {
        const target = action.anchor && ANCHORS[action.anchor]
          ? {
              x: ANCHORS[action.anchor].x + ANCHORS[action.anchor].w / 2,
              y: ANCHORS[action.anchor].y + ANCHORS[action.anchor].h / 2,
            }
          : {
              x: Number.isFinite(action.x) ? Number(action.x) : state.cursor.x,
              y: Number.isFinite(action.y) ? Number(action.y) : state.cursor.y,
            };
        return {
          ...state,
          cursor: {
            visible: true,
            prevX: state.cursor.x,
            prevY: state.cursor.y,
            x: target.x,
            y: target.y,
            startFrame,
            durFrames: frames,
            clicking: false,
          },
        };
      }

      case 'app.cursorClick': {
        return {
          ...state,
          cursor: {
            ...state.cursor,
            visible: true,
            prevX: state.cursor.x,
            prevY: state.cursor.y,
            startFrame,
            durFrames: frames,
            clicking: true,
          },
        };
      }

      default:
        return state;
    }
  },

  resolveAnchor(_state, anchorId) {
    return ANCHORS[anchorId] ? { ...ANCHORS[anchorId] } : null;
  },
};

registerStageLogic(desktopAppLogic);
