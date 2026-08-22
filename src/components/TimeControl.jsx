import React, { useEffect, useRef, useState } from 'react';
import moment from 'moment-timezone';
import { utcToLocalInputInTz, localInputInTzToUtc } from '../utils/timeMath.js';

/**
 * Single control that both DISPLAYS and CONTROLS the simulated "now".
 *
 *   live   — green dot, wall-clock ticks each second
 *   frozen — red glowing pill with a "resume" button to go back to live
 *
 * Interaction: click anywhere on the pill to open the datetime picker.
 * Pick a time to freeze, hit Resume to go back to live.
 */
export default function TimeControl({ simulatedNow, setSimulatedNow, tz }) {
  const isFrozen = !!simulatedNow;
  const inputRef = useRef(null);

  // Tick a re-render every second while live, so the wall-clock label moves.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (isFrozen) return;
    const id = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [isFrozen]);

  const label = isFrozen
    ? moment.utc(simulatedNow).tz(tz).format('DD/MM/YYYY, hh:mm A')
    : moment.tz(tz).format('DD/MM/YYYY, hh:mm:ss A');

  // Seed the picker with the current PDT time when live, so the browser
  // doesn't open the calendar at its own machine-local default.
  const localValue = isFrozen
    ? utcToLocalInputInTz(simulatedNow, tz)
    : moment.tz(tz).format('YYYY-MM-DDTHH:mm');
  const maxLocal   = moment.tz(tz).format('YYYY-MM-DDTHH:mm');

  const onPickerClick = (e) => e.stopPropagation();

  const onPickerChange = (e) => {
    const v = e.target.value;
    if (!v) { setSimulatedNow(null); return; }
    const utc = localInputInTzToUtc(v, tz);
    // If the user just confirmed the seeded "current PDT" without moving it,
    // stay in live mode — freezing right at real now serves no purpose.
    const nowUtc = moment.utc().format('YYYY-MM-DDTHH:mm:ss');
    if (Math.abs(moment.utc(utc).diff(moment.utc(nowUtc), 'seconds')) < 60) {
      setSimulatedNow(null);
      return;
    }
    setSimulatedNow(utc);
  };

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    // showPicker() is the reliable way to open a datetime-local dropdown;
    // Chrome/Edge/Safari 16+/Firefox 101+ all support it.
    if (typeof el.showPicker === 'function') {
      try { el.showPicker(); return; } catch { /* fall through */ }
    }
    el.focus();
    el.click();
  };

  return (
    <div
      className={'time-control ' + (isFrozen ? 'frozen' : 'live')}
      onClick={openPicker}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); } }}
    >
      <span className="time-dot" />
      <span className="time-label">
        {label} {tzAbbrev(tz, isFrozen ? new Date(simulatedNow + 'Z') : new Date())}
      </span>
      {isFrozen && (
        <button
          className="time-resume"
          title="Resume live wall-clock"
          onClick={(e) => { e.stopPropagation(); setSimulatedNow(null); }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 4v6h-6" /><path d="M20.49 15A9 9 0 1 1 5.64 5.64L23 10" />
          </svg>
          Resume
        </button>
      )}
      <input
        ref={inputRef}
        type="datetime-local"
        step="60"
        className="time-hidden-input"
        value={localValue}
        max={maxLocal}
        onChange={onPickerChange}
        onClick={(e) => e.stopPropagation()}   // avoid re-triggering openPicker
        aria-label="Simulated now"
        tabIndex={-1}
      />
    </div>
  );
}

function tzAbbrev(tz, atDate = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' })
      .formatToParts(atDate)
      .find(p => p.type === 'timeZoneName')?.value || '';
  } catch { return ''; }
}
