// Seed = a fresh, dynamic starting state anchored to *today* in PST.
// Reset builds a new one each time so testers open the tool and see events
// on today's date, not a stale demo date frozen in code.

import moment from 'moment-timezone';

export const CYCLE_TZ = 'America/Los_Angeles';

/** Build a seed with today's ON_DUTY at 08:00 PST and DRIVING at 08:30 PST. */
export function buildSeed() {
  const todayInTz = moment.tz(CYCLE_TZ).startOf('day'); // today 00:00 PST
  const onDutyUtc  = todayInTz.clone().hour(8).minute(0).utc().format('YYYY-MM-DDTHH:mm:ss');
  const drivingUtc = todayInTz.clone().hour(8).minute(30).utc().format('YYYY-MM-DDTHH:mm:ss');
  const timelogId  = todayInTz.format('YYYY-MM-DD');

  return {
    simulatedNow: null,     // real wall-clock by default
    lastDay: '',
    hosSettings: {
      adverseDrivingExemption: false,
      breakRequired: 30,
      cargoType: 'PTY',
      cycleReset: 34,
      cycleTimezone: CYCLE_TZ,
      cycleType: 'USA_70_8',
      extendShiftForSmallSplitSleeper: false,
      isShortHaulEligible: false,
      overSizeExemption: false,
      region: 'USA',
      shortHaulExemption: false
    },
    prevDayInfo: null,
    exemptions: [],
    eventList: [
      { eventType: 'ON_DUTY', eventStartedAt: onDutyUtc,  timelogId, timezone: CYCLE_TZ },
      { eventType: 'DRIVING', eventStartedAt: drivingUtc, timelogId, timezone: CYCLE_TZ }
    ]
  };
}

// Back-compat: some imports still read SEED as an object.  Freeze it once at
// module load so both patterns work; call buildSeed() when you need a fresh one.
export const SEED = buildSeed();
