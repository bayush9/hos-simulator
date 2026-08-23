// Seed = a fresh, dynamic starting state anchored to *today* in PST.
// Reset builds a new one each time so testers open the tool starting from
// today's date, not a stale demo date frozen in code.

export const CYCLE_TZ = 'America/Los_Angeles';

/** Build a seed with today's date and an empty event list. */
export function buildSeed() {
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
    eventList: []
  };
}

// Back-compat: some imports still read SEED as an object.  Freeze it once at
// module load so both patterns work; call buildSeed() when you need a fresh one.
export const SEED = buildSeed();
