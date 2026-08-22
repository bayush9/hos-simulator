import moment from 'moment-timezone';

/**
 * Turn a naive datetime-local value ("YYYY-MM-DDTHH:mm") into the ISO string
 * the truckx-hos library expects for `eventStartedAt` (UTC, no offset marker).
 * The truckx-hos codebase treats these strings as UTC, so we do too.
 */
export function bareIso(dateStr) {
  if (!dateStr) return '';
  // datetime-local is already YYYY-MM-DDTHH:mm — pad seconds
  const m = dateStr.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(:\d{2})?$/);
  if (!m) return dateStr;
  return m[1] + (m[2] ?? ':00');
}

/**
 * Format a UTC bare ISO string into the driver's timezone for the timeline
 * labels.  Used purely for display.
 */
export function fmtInTz(bareIsoStr, tz, fmt = 'HH:mm') {
  if (!bareIsoStr) return '';
  return moment.utc(bareIsoStr).tz(tz).format(fmt);
}

export function dayIdInTz(bareIsoStr, tz) {
  return moment.utc(bareIsoStr).tz(tz).format('YYYY-MM-DD');
}

export function startOfDayUtcIso(dayId, tz) {
  return moment.tz(dayId + 'T00:00:00', tz).utc().format('YYYY-MM-DDTHH:mm:ss');
}

export function endOfDayUtcIso(dayId, tz) {
  return moment.tz(dayId + 'T23:59:59', tz).utc().format('YYYY-MM-DDTHH:mm:ss');
}

/** Minutes between two bare ISO strings (both UTC). */
export function minutesBetween(a, b) {
  return moment.utc(b).diff(moment.utc(a), 'minutes');
}

export function addMinutesBareIso(bareIsoStr, mins) {
  return moment.utc(bareIsoStr).add(mins, 'minutes').format('YYYY-MM-DDTHH:mm:ss');
}

/**
 * Convert stored-UTC bare-ISO ("2026-02-20T17:00:00") → the string a
 * <input type="datetime-local"> should show for a given TZ.  E.g. UTC 17:00
 * in America/Los_Angeles (PST) → "2026-02-20T09:00".
 */
export function utcToLocalInputInTz(utcIso, tz) {
  if (!utcIso) return '';
  return moment.utc(utcIso).tz(tz).format('YYYY-MM-DDTHH:mm');
}

/**
 * Reverse: the string a <input type="datetime-local"> gave us, interpreted
 * as a wall-clock in `tz`, back to bare UTC ISO for storage.
 * "2026-02-20T09:00" in America/Los_Angeles → "2026-02-20T17:00:00".
 */
export function localInputInTzToUtc(localStr, tz) {
  if (!localStr) return '';
  return moment.tz(localStr, tz).utc().format('YYYY-MM-DDTHH:mm:ss');
}
