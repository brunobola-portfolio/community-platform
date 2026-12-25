/** Numbers shared by the rules, the presets and the draw; apart so neither imports the other in a circle. */

/** Points in one game of Sueca; a match of N games always adds up to N × 120. */
export const SUECA_POINTS_PER_GAME = 120;
export const SUECA_GAME_OPTIONS = [3, 5, 7, 9] as const;
/** Highest score anyone may type; stops a slipped finger (6000 for 600) at the door. */
export const MAX_SCORE = 9999;
export const MAX_TEAMS = 128;
export const MAX_TEAM_PLAYERS = 20;
/** Format "rounds": what a tournament gets when nobody chose. */
export const DEFAULT_ROUNDS = 5;
export const DEFAULT_QUALIFIERS = 8;
export const MAX_ROUNDS = 20;
export const MAX_QUALIFIERS = 64;
