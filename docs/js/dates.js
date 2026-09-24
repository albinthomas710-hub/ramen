/**
 * Date helpers on plain "YYYY-MM-DD" strings, computed in UTC so results do
 * not shift with the viewer's timezone.
 */

const DAY_MS = 86_400_000;

/**
 * @param {string} iso YYYY-MM-DD
 * @returns {number} UTC milliseconds at midnight
 */
function toMs(iso) {
  return Date.parse(`${iso}T00:00:00Z`);
}

/**
 * @param {number} ms
 * @returns {string}
 */
function fromMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * The Monday of the week containing `iso`.
 * @param {string} iso
 * @returns {string}
 */
export function mondayOf(iso) {
  const ms = toMs(iso);
  if (Number.isNaN(ms)) return iso;
  const day = new Date(ms).getUTCDay();
  return fromMs(ms - ((day + 6) % 7) * DAY_MS);
}

/**
 * `iso` plus `days` days.
 * @param {string} iso
 * @param {number} days
 * @returns {string}
 */
export function addDays(iso, days) {
  return fromMs(toMs(iso) + days * DAY_MS);
}

/**
 * Whole weeks from `from` to `to` (both Mondays or any days; floor of days / 7).
 * @param {string} from
 * @param {string} to
 * @returns {number}
 */
export function weeksBetween(from, to) {
  return Math.floor((toMs(to) - toMs(from)) / (7 * DAY_MS));
}

/**
 * True when `iso` falls in [start, start + 7 days).
 * @param {string} iso
 * @param {string} start
 * @returns {boolean}
 */
export function inWeek(iso, start) {
  const t = toMs(iso);
  const s = toMs(start);
  return t >= s && t < s + 7 * DAY_MS;
}
