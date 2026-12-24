import type React from 'react';
import type { TheaterPropProps } from '../../types';
import { CutInCard } from './CutInCard';
import { Chalkboard } from './Chalkboard';
import { DisclaimerScroll } from './DisclaimerScroll';
import { Notepad } from './Notepad';
import { ErrorStorm } from './ErrorStorm';
import { Confetti } from './Confetti';
import { CounterBadge } from './CounterBadge';

const PROP_REGISTRY = new Map<string, React.FC<TheaterPropProps>>([
  ['__cutIn', CutInCard],
  ['chalkboard', Chalkboard],
  ['disclaimerScroll', DisclaimerScroll],
  ['notepad', Notepad],
  ['errorStorm', ErrorStorm],
  ['confetti', Confetti],
  ['counterBadge', CounterBadge],
]);

export function registerBuiltInProp(kind: string, component: React.FC<TheaterPropProps>): void {
  PROP_REGISTRY.set(kind, component);
}

export function getBuiltInProp(kind: string): React.FC<TheaterPropProps> | null {
  return PROP_REGISTRY.get(kind) ?? null;
}
