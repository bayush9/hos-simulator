// scanAllStates and the build* visual helpers are resolved per-version — see
// ./versions.js. "current" is the linked @truckxinc/truckx-hos package;
// everything else is a vendored source snapshot of an older tag, so a
// version dropdown can replay the exact same payload through it.
import moment from 'moment-timezone';
import { loadHosVersion, DEFAULT_HOS_VERSION } from './versions.js';
import { withSimulatedNow } from '../time/timeTravel.js';

/**
 * Run a full HOS scan with an optional simulated "now", against a selected
 * library version.
 *
 * The library is smart enough to carry the last event forward across gaps
 * (defaulting to OFF_DUTY if there is no prior event), so we pass exactly
 * what the UI shows — no synthetic midnights, no padding.
 *
 * @returns {Promise<{result, visuals, error, sortedEventList}>}
 */
export async function runScan(payload) {
  const {
    eventList,
    hosSettings,
    prevDayInfo,
    lastDay = '',
    exemptions = [],
    simulatedNow = null,
    version = DEFAULT_HOS_VERSION
  } = payload;

  // Deep-clone events — scanAllStates mutates each event (adds errorList, etc.).
  // Without this, mutations bleed back into React state and trigger re-render loops.
  //
  // ALSO: drop any event whose start is after the effective "now".  When the
  // tester rewinds time, the library must not be shown future events — it would
  // count them as already happened and blow past the drive/shift caps.
  const effectiveNow = simulatedNow || moment.utc().format('YYYY-MM-DDTHH:mm:ss');
  const sorted = eventList
    .map((e) => ({ ...e }))
    .filter((e) => e.eventStartedAt <= effectiveNow)
    .sort((a, b) =>
      a.eventStartedAt < b.eventStartedAt ? -1 : a.eventStartedAt > b.eventStartedAt ? 1 : 0
    );

  // Clone hosSettings — the library mutates it in place (e.g.
  // adverseDrivingExemption flips from false → true when an ADVERSE window is
  // detected, hosUsa.js:1673).  Without the clone, the mutation leaks back
  // into React state and the next scan sees adverse "already active" and
  // never applies the +2h bump again.
  const hosSettingsForScan = { ...hosSettings };
  const exemptionsForScan = exemptions.map((e) => ({ ...e }));

  // scanAllStates dereferences stateChangeList[0] unconditionally — return
  // an empty-but-shaped result instead of crashing when the tester wipes
  // their events.
  if (sorted.length === 0) {
    return {
      result: { stateChangeList: [], markerList: [], perDayInfoList: [], hosAlerts: emptyAlerts(hosSettings) },
      visuals: emptyVisuals(),
      error: null,
      sortedEventList: []
    };
  }

  let error = null;
  let result = null;
  let visuals = null;

  try {
    const { scanAllStates, buildDriveAction, buildDutyAction, buildCurrentCycle, buildCircularAction } =
      await loadHosVersion(version);

    withSimulatedNow(simulatedNow, () => {
      result = scanAllStates(
        sorted,
        hosSettingsForScan,
        prevDayInfo && prevDayInfo.timelogId ? prevDayInfo : null,
        lastDay || '',
        exemptionsForScan,
        () => {}
      );
      const region = 'USA';
      visuals = {
        drive: buildDriveAction(result.hosAlerts, region),
        duty: buildDutyAction(result.hosAlerts, region),
        cycle: buildCurrentCycle(result.hosAlerts, region),
        circular: buildCircularAction(result.hosAlerts, region)
      };
    });
  } catch (e) {
    error = e;
  }

  return { result, visuals, error, sortedEventList: sorted };
}

function emptyAlerts() {
  return {
    drivingMinsLeft: 660, drivingMinsMax: 660,
    shiftMinsLeft:   840, shiftMinsMax:   840,
    cycleMinsLeft:  4200, cycleMinsMax:  4200,
    cycleDay: 0, cycleDaysMax: 8,
    atBreakMins: 0, atBreakMinsMax: 30,
    breakSatisfied: false, timeToBreakMax: 480, readyToDrive: true,
    timeToBreak: 480, breakOverdueMins: 0, timelogId: ''
  };
}
function emptyVisuals() {
  return {
    drive:    { completedHours: '11:00', totalHours: '11:00', progress: 100 },
    duty:     { completedHours: '14:00', totalHours: '14:00', progress: 100 },
    cycle:    { completedHours: '70:00', totalHours: '70', progress: 100, cycle_day: 8, cycle_days_max: 8 },
    circular: { name: 'Ready', completedHours: '00:00', totalHours: '00', progress: 0, breakIn: '00:00' }
  };
}
