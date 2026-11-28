/**
 * Every printable manual. To add one: write it as a Manual in its own file,
 * list it here and run `npm run manual -- <id>`. See docs/MANUALS.md.
 */

import { TOURNAMENT_MANUAL } from './tournament';
import type { Manual } from './types';

export const MANUALS: Manual[] = [TOURNAMENT_MANUAL];

export const getManual = (id: string): Manual | undefined => MANUALS.find((m) => m.id === id);

export { renderManual } from './render';
export type * from './types';
