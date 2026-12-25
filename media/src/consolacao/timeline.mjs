// Timing of the film about those who lose and keep playing: read by the picture and by the music.
export const FPS = 30;
export const DURATION = 72; // seconds

export const SCENES = {
  point: [0, 5.4], strike: [5.4, 10.4], onward: [10.4, 17.4],
  lanes: [17.4, 29.4],
  rules: [29.4, 35], draw: [35, 41.6], follow: [41.6, 47], tv: [47, 52.6], melee: [52.6, 57.4], honours: [57.4, 62.4],
  outro: [62.4, 72],
};
/** The scenes filmed on the court; the others show the platform. */
export const COURT = ["point", "strike", "onward", "lanes", "outro"];
export const MUSIC = { arp: SCENES.lanes[0], drums: SCENES.rules[0], end: SCENES.outro[0] };

// Moments inside scenes. The first three are counted from the start of their own shot, like the court counts them
export const LANDS = 2.05, HIT = 1.55, CORD = 1.92;
export const LANES = { split: 2.6, third: 7.2, end: 12 };
export const RULES_SIDES = 32;
export const DRAW_STEPS = [35, 37, 38.8, 40.2];
export const FOLLOW_STEPS = [41.6, 43.4, 45.2];
export const TV_STEPS = [47, 48.9, 50.7];
export const MELEE_DONE = 54.8;

const S = SCENES;
export const SFX = [
  { t: LANDS, kind: "thud" }, { t: LANDS + 0.35, kind: "roll" },
  { t: S.strike[0] + HIT, kind: "clack" }, { t: S.strike[0] + HIT + 0.5, kind: "roll" },
  { t: S.onward[0] + 0.1, kind: "roll" },
  { t: S.lanes[0] + LANES.split, kind: "sweep" }, { t: S.lanes[0] + LANES.third, kind: "sweep" },
  ...["rules", "draw", "follow", "tv", "melee", "honours", "outro"].map((n) => ({ t: S[n][0], kind: "whoosh" })),
  { t: RULES_SIDES, kind: "click" },
  { t: DRAW_STEPS[1] - 0.15, kind: "click" }, { t: DRAW_STEPS[1], kind: "pop" }, { t: DRAW_STEPS[2], kind: "tick" }, { t: DRAW_STEPS[3], kind: "pop" },
  { t: FOLLOW_STEPS[1], kind: "tick" }, { t: FOLLOW_STEPS[2], kind: "tick" },
  { t: TV_STEPS[1], kind: "tick" }, { t: TV_STEPS[2], kind: "tick" },
  { t: MELEE_DONE, kind: "pop" }, { t: S.honours[0] + 0.6, kind: "sweep" },
];
