// @ts-check
import { planOpeningSamples } from './opening.mjs';

/** Both renderers must inspect the same original-film opening, even in a long first shot. */
export function segmentCheckTimes(segment, { duration, fps, events = [], quick = false, opening = true }) {
  const { start, end } = segment;
  const regular = (quick ? [.5] : [.15, .5, .85]).map(k => start + (end - start) * k);
  const early = !quick && opening ? planOpeningSamples({ duration, fps, events })
    .map(point => point.t).filter(t => t >= start && t < end) : [];
  return [...new Set([...regular, ...early])].sort((a, b) => a - b);
}
