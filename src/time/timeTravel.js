// Time-travel helper for the truckx-hos library.
//
// The library's "now" enters through:
//   1. moment.utc() / moment() / moment.tz(...) with no args  (helper.js:getUtcNowF)
//   2. new Date()                                             (helper.js:getTzNowDateF)
//
// We freeze both so scanAllStates computes as if `simulatedNow` were wall-clock.
//
// Only Date is faked — setTimeout/setInterval stay real so React can render.

import moment from 'moment-timezone';
import FakeTimers from '@sinonjs/fake-timers';

/**
 * Run `fn` with time frozen at `simulatedIsoOrMs`.
 * Restores real time even if `fn` throws.
 *
 * @param {string|number|Date|null|undefined} simulatedIsoOrMs
 *   - string: ISO datetime like "2026-02-20T14:30:00Z" (parsed as UTC when no offset)
 *   - number: epoch ms
 *   - Date: any Date instance
 *   - null / undefined: no freeze (runs with real wall-clock time)
 * @param {() => T} fn
 * @returns {T}
 * @template T
 */
export function withSimulatedNow(simulatedIsoOrMs, fn) {
  if (simulatedIsoOrMs == null || simulatedIsoOrMs === '') {
    return fn();
  }

  const t = normalizeToMs(simulatedIsoOrMs);
  if (!Number.isFinite(t)) {
    // eslint-disable-next-line no-console
    console.warn('[withSimulatedNow] invalid time, running with real now:', simulatedIsoOrMs);
    return fn();
  }

  const prevMomentNow = moment.now;
  let clock = null;
  try {
    // moment override — catches moment(), moment.utc(), moment.tz(zone) with no args
    moment.now = () => t;
    // Only fake Date; leave timers alone
    clock = FakeTimers.install({ now: t, toFake: ['Date'] });
    return fn();
  } finally {
    if (clock) {
      try { clock.uninstall(); } catch { /* ignore */ }
    }
    moment.now = prevMomentNow;
  }
}

function normalizeToMs(v) {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    // Bare datetime-local (no Z, no offset) — treat as UTC for consistency across machines
    const looksBareLocal = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v);
    return new Date(looksBareLocal ? v + 'Z' : v).getTime();
  }
  return NaN;
}

/**
 * Convenience: freeze time, call scanAllStates, unfreeze.
 * Any post-processing that also needs the frozen clock (e.g. buildDriveAction
 * comparing timelogId to today) should happen inside the callback.
 */
export function scanWithSimulatedNow(simulatedIsoOrMs, scanAllStates, args) {
  return withSimulatedNow(simulatedIsoOrMs, () => scanAllStates(...args));
}
