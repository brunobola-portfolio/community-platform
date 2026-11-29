// Shared timeline for the film: the picture (film.html) and the music (audio.mjs) both read it,
// so sound effects land on the frame they belong to.
export const FPS = 30;
export const DURATION = 116; // seconds

export const SCENES = {
  intro: [0, 5],
  event: [5, 14],
  news: [14, 21],
  phone: [21, 32],
  regs: [32, 40],
  regAdd: [40, 48],
  pay: [48, 55],
  format: [55, 62],
  draw: [62, 70],
  results: [70, 78],
  tv: [78, 90],
  phones: [90, 96],
  podium: [96, 103],
  access: [103, 108],
  outro: [108, 116],
};

// When the music layers come in and out (audio.mjs)
export const MUSIC = { arp: SCENES.event[0], drums: SCENES.phone[0], end: SCENES.outro[0] };

// Moments inside scenes
export const EVENT_TYPE = [5.7, 7.5];       // the title is typed (25 frames)
export const NEWS_TYPE = [14.7, 16.3];
export const PHONE_STEPS = [21.2, 23.6, 26.0, 27.4, 29.6]; // news, event, typing, form, sent
export const PHONE_TYPE = [26.0, 27.3];
export const REG_CONFIRM = 36.0;
export const ADD_TYPE = [40.8, 42.2];
export const ADD_WARN = 42.4;
export const ADD_FIX = 45.6;
export const PRINT_IN = 65.2;
export const RESULT_TYPE = [70.9, 71.7];
export const RESULT_STEPS = [73.0, 75.6];
export const TV_STEPS = [78.0, 81.0, 84.0, 87.0];
export const FINISH_PODIUM = 98.6;

const whoosh = Object.entries(SCENES).filter(([k]) => k !== "intro").map(([, [a]]) => ({ t: a, kind: "whoosh" }));
export const SFX = [
  { t: 1.75, kind: "pop" },
  ...whoosh,
  { t: PHONE_STEPS[1], kind: "click" }, { t: PHONE_STEPS[2], kind: "click" }, { t: PHONE_STEPS[4], kind: "pop" },
  { t: REG_CONFIRM, kind: "pop" },
  { t: ADD_WARN, kind: "tick" }, { t: ADD_FIX, kind: "pop" },
  { t: PRINT_IN, kind: "sweep" },
  { t: RESULT_TYPE[1], kind: "click" }, { t: RESULT_STEPS[0], kind: "tick" }, { t: RESULT_STEPS[1], kind: "tick" },
  ...TV_STEPS.slice(1).map((t) => ({ t, kind: "tick" })),
  { t: FINISH_PODIUM, kind: "sweep" }, { t: FINISH_PODIUM + 0.6, kind: "tickHi" },
  { t: 110.2, kind: "pop" },
];
