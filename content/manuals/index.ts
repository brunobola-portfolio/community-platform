/**
 * Every printable manual. To add one: write it as a Manual in its own file,
 * list it here and run `npm run manual -- <id>`. See docs/MANUALS.md.
 */

import { PETANCA_CLUB_MANUAL } from './petancaClub';
import { PETANCA_TASKS_MANUAL } from './petancaTasks';
import { TOURNAMENT_MANUAL } from './tournament';
import { TOURNAMENT_PLAYERS_MANUAL } from './tournamentPlayers';
import type { Manual } from './types';

export const MANUALS: Manual[] = [TOURNAMENT_MANUAL, TOURNAMENT_PLAYERS_MANUAL, PETANCA_CLUB_MANUAL, PETANCA_TASKS_MANUAL];

export const getManual = (id: string): Manual | undefined => MANUALS.find((m) => m.id === id);

export { manualShotNames, renderManual } from './render';
export type * from './types';
