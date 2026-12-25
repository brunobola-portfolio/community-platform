/**
 * Which of the opening hours apply today and tomorrow. The board types them as
 * free text ("Seg–Sex: 9:00–18:00 · Sáb: 13:00–23:00") and a small model reads
 * the wrong half of it, so the two days people ask about are worked out here.
 * Text that is not plainly days followed by hours is left alone: no answer
 * beats a wrong one.
 */

import { addDays, todayIso, weekdayOf } from "./dates";

const DAYS = [
  { name: "domingo", pattern: "dom(?:ingo)?s?" },
  { name: "segunda-feira", pattern: "(?:seg|segunda)s?" },
  { name: "terça-feira", pattern: "(?:ter|terca)s?" },
  { name: "quarta-feira", pattern: "(?:qua|quarta)s?" },
  { name: "quinta-feira", pattern: "(?:qui|quinta)s?" },
  { name: "sexta-feira", pattern: "(?:sex|sexta)s?" },
  { name: "sábado", pattern: "sab(?:ado)?s?" },
];
const DAY = `\\b(?:${DAYS.map((d) => d.pattern).join("|")})\\b\\.?(?:-feiras?)?`;
/** One day or a span of them: "seg-sex", "segunda a sexta-feira". */
const SPAN = new RegExp(`(${DAY})(?:\\s*(?:-|\\ba\\b|\\bate\\b)\\s*(${DAY}))?`, "g");
/** Hours that depend on the season or have exceptions need a person to read them. */
const CONDITIONAL = /feriado|verao|inverno|exce|exec|quinzena|marcacao|jan|fev|mar[^c]|abr|mai|jun|jul|ago|set|out|nov|dez|primeir|ultim/;
const JOINS_DAYS = /^[\s,e&/]*$/;
const CLOSED = /encerrad|fechad/;

/** Same length as the original, so positions found here also cut the original text. */
function simplified(text: string): string {
  return [...text].map((c) => {
    if (/[–—]/.test(c)) return "-";
    const bare = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return bare.length === c.length ? bare : " ".repeat(c.length);
  }).join("");
}

const dayIndex = (word: string) => DAYS.findIndex((d) => new RegExp(`^${d.pattern}(?:\\.|-|$)`).test(word));

/** Hours per weekday (0 is Sunday), or null when the text is not a plain list of days and hours. */
export function weeklyHours(text: string): Map<number, string> | null {
  const flat = simplified(text);
  if (CONDITIONAL.test(flat)) return null;
  const spans = [...flat.matchAll(SPAN)];
  if (!spans.length || flat.slice(0, spans[0].index).trim()) return null;
  const week = new Map<number, string>();
  let waiting: number[] = [];
  for (const [i, span] of spans.entries()) {
    const from = dayIndex(span[1]);
    const to = span[2] ? dayIndex(span[2]) : from;
    for (let day = from; ; day = (day + 1) % 7) {
      waiting.push(day);
      if (day === to) break;
    }
    const start = span.index + span[0].length;
    const end = spans[i + 1]?.index ?? flat.length;
    if (i + 1 < spans.length && JOINS_DAYS.test(flat.slice(start, end))) continue;
    const hours = text.slice(start, end).replace(/^[\s:,.;·|]+|[\s:,.;·|]+$/g, "").replace(/^d?[aà]s\s+/i, "").trim();
    const bare = flat.slice(start, end);
    if (!/\d/.test(bare) && !CLOSED.test(bare)) return null;
    for (const day of waiting) week.set(day, week.has(day) ? `${week.get(day)} e ${hours}` : hours);
    waiting = [];
  }
  return week;
}

/** National holidays on a fixed date, when the usual hours may not hold. The ones that follow Easter are left out. */
const HOLIDAYS = new Set(["01-01", "04-25", "05-01", "06-10", "08-15", "10-05", "11-01", "12-01", "12-08", "12-25"]);

/** "Horário habitual hoje (terça-feira, não é feriado): 9:00–18:00; amanhã (…): 9:00–18:00." */
export function hoursAround(openingHours: string | undefined, now: number): string | undefined {
  const week = openingHours ? weeklyHours(openingHours) : null;
  if (!week) return undefined;
  // Said of each day: told only about a holiday today, a small model warns about tomorrow too
  const of = (at: number) => {
    const day = weekdayOf(at);
    const [kind, note] = HOLIDAYS.has(todayIso(at).slice(5)) ? ["feriado", ", mas pode estar fechado; convém confirmar"] : ["não é feriado", ""];
    return `(${DAYS[day].name}, ${kind}): ${week.get(day) ?? "sem horário indicado"}${note}`;
  };
  return `Horário habitual hoje ${of(now)}; amanhã ${of(addDays(now, 1))}.`;
}
