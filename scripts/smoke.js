// Verify the time-travel primitive works.  We can't easily run the full library
// under bare Node (its imports have no extensions) — that's fine, vite handles
// that.  What we prove here is that withSimulatedNow(t, fn) makes both moment
// and `new Date` observe `t`.
import moment from 'moment-timezone';
import { withSimulatedNow } from '../src/time/timeTravel.js';

const target = '2026-02-20T14:00:00Z';
const targetMs = new Date(target).getTime();

withSimulatedNow(target, () => {
  const m = moment.utc().format();
  const d = new Date().toISOString();
  const mNow = moment.now();
  console.log('moment.utc()            =>', m);
  console.log('new Date().toISOString =>', d);
  console.log('moment.now() ms         =>', mNow, '(target', targetMs + ')');
  if (mNow !== targetMs) { console.error('FAIL moment.now'); process.exit(1); }
  if (Date.now() !== targetMs) { console.error('FAIL Date.now'); process.exit(1); }
});

// Outside the freeze, wall-clock is restored.
const drift = Math.abs(Date.now() - targetMs);
if (drift < 1000) { console.error('FAIL wall-clock not restored'); process.exit(1); }
console.log('OK — real Date.now restored (drift', drift, 'ms)');
