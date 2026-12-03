/**
 * Tashkent has been UTC+5 all year (no daylight saving), so this matches the database's
 * `now() at time zone 'Asia/Tashkent'` without depending on Intl time-zone support in the JS engine.
 */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

/** Today's date in Tashkent as YYYY-MM-DD. */
export function tashkentToday(now: Date = new Date()): string {
  return new Date(now.getTime() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Today's weekday in Tashkent (0 = Sunday, 6 = Saturday). */
export function tashkentWeekday(now: Date = new Date()): number {
  return new Date(now.getTime() + TASHKENT_OFFSET_MS).getUTCDay();
}
