/**
 * Dates as the assistant says them. Small models get weekdays and "faltam X
 * dias" wrong, so both are worked out here and handed over as text.
 */

import { DEFAULT_TIMEZONE, parseEventDate } from "../time";

const WEEKDAYS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DAY_MS = 86_400_000;

interface WallClock { year: number; month: number; day: number; hour: number; minute: number }

/** What the clock on the wall shows in Portugal at an instant. */
function wallClock(at: number): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: DEFAULT_TIMEZONE, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(at));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

const pad = (n: number) => String(n).padStart(2, "0");
const dayNumber = (c: WallClock) => Date.UTC(c.year, c.month - 1, c.day) / DAY_MS;
const dayText = (c: WallClock) => `${WEEKDAYS[new Date(Date.UTC(c.year, c.month - 1, c.day)).getUTCDay()]}, ${c.day} de ${MONTHS[c.month - 1]} de ${c.year}`;

/** "sexta-feira, 25 de dezembro de 2026, 14:32". */
export function nowText(now: number): string {
  const c = wallClock(now);
  return `${dayText(c)}, ${pad(c.hour)}:${pad(c.minute)}`;
}

/** "2026-12-25": today in Portugal, comparable with the start of a stored event date. */
export function todayIso(now: number): string {
  const c = wallClock(now);
  return `${c.year}-${pad(c.month)}-${pad(c.day)}`;
}

/** Weekday in Portugal at an instant; 0 is Sunday. */
export function weekdayOf(now: number): number {
  return new Date(dayNumber(wallClock(now)) * DAY_MS).getUTCDay();
}

/** The same moment some days later; noon keeps the day right when the clocks change. */
export function addDays(now: number, days: number): number {
  const c = wallClock(now);
  return Date.UTC(c.year, c.month - 1, c.day + days, 12);
}

/** Midnight is how a date saved without a time reads. */
const isAllDay = (c: WallClock) => c.hour === 0 && c.minute === 0;

/** "sábado, 2 de janeiro de 2027, às 15:00"; the stored text when it is not a date. */
export function eventDateText(date: string): string {
  const at = parseEventDate(date);
  if (Number.isNaN(at)) return date;
  const c = wallClock(at);
  return isAllDay(c) ? dayText(c) : `${dayText(c)}, às ${pad(c.hour)}:${pad(c.minute)}`;
}

/** Same rule as the agenda (utils/eventTime.ts): over once it starts, or at the end of the day when it has no hour. */
export function isUpcoming(date: string, now: number): boolean {
  const at = parseEventDate(date);
  if (Number.isNaN(at)) return false;
  return (isAllDay(wallClock(at)) ? at + DAY_MS - 1 : at) >= now;
}

/** "hoje", "amanhã", "daqui a 9 dias", "há 3 dias". */
export function relativeDay(date: string, now: number): string {
  const at = parseEventDate(date);
  if (Number.isNaN(at)) return "";
  const days = dayNumber(wallClock(at)) - dayNumber(wallClock(now));
  if (days === 0) return isUpcoming(date, now) ? "hoje" : "hoje, já começou";
  if (days === 1) return "amanhã";
  if (days === -1) return "ontem";
  return days > 0 ? `daqui a ${days} dias` : `há ${-days} dias`;
}
