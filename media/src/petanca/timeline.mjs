// Timing of the petanca film, read by its picture (film.html) and by the music (../audio.mjs).
export const FPS = 30;
export const DURATION = 78; // seconds

export const SCENES = {
  intro: [0, 4],
  club: [4, 9.6],
  access: [9.6, 15.8],
  create: [15.8, 21.4],
  promo: [21.4, 27.4],
  signUp: [27.4, 33.4],
  draw: [33.4, 37.8],
  results: [37.8, 45],
  tv: [45, 50.6],
  final: [50.6, 57.8],
  raffle: [57.8, 67.4],
  ranking: [67.4, 72.2],
  outro: [72.2, 78],
};

export const MUSIC = { arp: SCENES.club[0], drums: SCENES.promo[0], end: SCENES.outro[0] };

// Moments inside scenes
export const ACCESS_STEPS = [9.6, 11.8, 13.7];        // the profile, the club, the invitation
export const CREATE_HOW = 18.3;
export const PROMO_FAN = 23.4;                        // the dialog gives way to the finished pieces
export const SIGN_STEPS = [27.4, 29.0, 30.2, 31.6];   // the event, typing the name, the form, received
export const SIGN_TYPE = [29.1, 30.1];
export const DRAW_DONE = 35.4;
export const CALL_STEPS = [37.8, 39.8, 41.6, 43.4];   // the queue, on court, the score pad, saved
export const TV_TABLE = 48.2;
export const FINAL_PODIUM = 53.0;
export const FINAL_PAPER = 55.0;
export const SELL_STEPS = [57.8, 59.4, 60.8];
export const RAFFLE_TV = 62.0;
export const RAFFLE_REEL = [62.6, 66.0];
export const RAFFLE_LANDS = 66.0;

const whoosh = Object.entries(SCENES).filter(([k]) => k !== "intro").map(([, [a]]) => ({ t: a, kind: "whoosh" }));
export const SFX = [
  { t: 1.75, kind: "pop" },
  ...whoosh,
  { t: ACCESS_STEPS[1], kind: "click" }, { t: ACCESS_STEPS[2], kind: "pop" },
  { t: CREATE_HOW, kind: "click" },
  { t: PROMO_FAN, kind: "sweep" },
  { t: SIGN_STEPS[1], kind: "click" }, { t: SIGN_STEPS[3], kind: "pop" },
  { t: DRAW_DONE, kind: "pop" },
  { t: CALL_STEPS[1], kind: "click" }, { t: CALL_STEPS[2], kind: "click" }, { t: CALL_STEPS[3], kind: "tick" },
  { t: TV_TABLE, kind: "tick" },
  { t: FINAL_PODIUM, kind: "sweep" }, { t: FINAL_PAPER, kind: "tick" },
  { t: SELL_STEPS[1], kind: "click" }, { t: SELL_STEPS[2], kind: "pop" },
  { t: RAFFLE_TV, kind: "click" }, { t: RAFFLE_LANDS, kind: "tickHi" },
  { t: 73.8, kind: "pop" },
];
