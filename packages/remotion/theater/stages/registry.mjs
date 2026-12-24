// @ts-check
/**
 * Pure-JS stage logic registry shared between Node CLI compiler and browser runtime.
 * Zero React/DOM imports.
 */

const CUSTOM_FALLBACK_LOGIC = {
  id: 'custom',
  initialState(cfg) {
    return cfg ? { ...cfg } : {};
  },
  reduce(state) {
    return state;
  },
  resolveAnchor() {
    return null;
  },
};

const REGISTRY = new Map([['custom', CUSTOM_FALLBACK_LOGIC]]);

/**
 * Register a pure-JS stage logic plugin.
 * @param {{ id: string, initialState: Function, reduce: Function, estimateDuration?: Function, resolveAnchor: Function }} logic
 */
export function registerStageLogic(logic) {
  if (!logic || typeof logic.id !== 'string' || !logic.id) {
    throw new Error('registerStageLogic requires a non-empty logic.id');
  }
  REGISTRY.set(logic.id, logic);
  return logic;
}

/**
 * Retrieve stage logic by kind (falls back to `custom` no-op logic for custom/unknown stages).
 * @param {string} kind
 */
export function getStageLogic(kind) {
  return REGISTRY.get(kind) ?? CUSTOM_FALLBACK_LOGIC;
}

/**
 * Check whether a stage kind is explicitly registered.
 * @param {string} kind
 */
export function hasStageLogic(kind) {
  return REGISTRY.has(kind);
}
