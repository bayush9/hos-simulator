import React from 'react';
import moment from 'moment-timezone';
import { CYCLE_TYPES } from '../constants/cycleTypes.js';
import { CARGO_TYPES } from '../constants/cargoTypes.js';
import TimeControl from './TimeControl.jsx';
import { utcToLocalInputInTz, localInputInTzToUtc } from '../utils/timeMath.js';

const CYCLE_TZ = 'America/Los_Angeles';

export default function ControlsPanel({
  simulatedNow, setSimulatedNow,
  lastDay, setLastDay,
  hosSettings, setHosSettings,
  exemptions, setExemptions,
  onReset, onShareUrl
}) {
  const patch = (k, v) => setHosSettings({ ...hosSettings, [k]: v });
  const tz = hosSettings.cycleTimezone;

  return (
    <div>
      <h3 className="section">Time</h3>
      <TimeControl simulatedNow={simulatedNow} setSimulatedNow={setSimulatedNow} tz={tz} />

      <h3 className="section">Cycle</h3>
      <div className="field">
        <label>Cycle type</label>
        <select value={hosSettings.cycleType} onChange={(e) => patch('cycleType', e.target.value)}>
          {CYCLE_TYPES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label>Cargo type</label>
        <select value={hosSettings.cargoType} onChange={(e) => patch('cargoType', e.target.value)}>
          {CARGO_TYPES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>

      <h3 className="section">Exemption flags</h3>
      {[
        ['adverseDrivingExemption', 'Adverse driving'],
        ['extendShiftForSmallSplitSleeper', 'Extend shift (small split)'],
        ['isShortHaulEligible', 'Short-haul eligible'],
        ['overSizeExemption', 'Over-size'],
        ['shortHaulExemption', 'Short-haul exemption']
      ].map(([k, label]) => (
        <div className="field check" key={k}>
          <label>{label}</label>
          <input type="checkbox" checked={!!hosSettings[k]}
                 onChange={(e) => patch(k, e.target.checked)} />
        </div>
      ))}

      <h3 className="section">lastDay override</h3>
      <div className="field">
        <label>lastDay</label>
        <input
          type="date"
          value={lastDay || ''}
          onChange={(e) => setLastDay(e.target.value)}
        />
      </div>

      <h3 className="section">Exemptions</h3>
      <ExemptionsMini value={exemptions} onChange={setExemptions} simulatedNow={simulatedNow} />

      <h3 className="section">Actions</h3>
      <div className="row">
        <button className="btn" onClick={onShareUrl}>Copy share URL</button>
        <button className="btn danger" onClick={onReset}>Reset all</button>
      </div>
    </div>
  );
}

function ExemptionsMini({ value, onChange, simulatedNow }) {
  // Exemption times are STORED as UTC bare-ISO ("2026-08-22T22:30:00") — this
  // is what the library expects: it reads them via moment.utc(startTime).
  // The picker displays them in cycleTimezone (PDT/PST) and converts on write.
  const nowUtc = simulatedNow || moment.utc().format('YYYY-MM-DDTHH:mm:ss');

  const isActive = (ex) => {
    if (!ex.startTime || !ex.endTime) return false;
    return ex.startTime <= nowUtc && ex.endTime >= nowUtc;
  };

  const add = () => {
    const nowUtc = moment.utc().format('YYYY-MM-DDTHH:mm:ss');
    onChange([...value, {
      id: Date.now(),
      user_id: '',
      startTime: nowUtc,
      endTime: nowUtc,
      exemption: 'ADVERSE'
    }]);
  };
  const rm = (i) => onChange(value.filter((_, idx) => idx !== i));
  const patchLocalToUtc = (i, k, localVal) => {
    const utc = localVal ? localInputInTzToUtc(localVal, CYCLE_TZ) : '';
    onChange(value.map((x, idx) => idx === i ? { ...x, [k]: utc } : x));
  };
  const patchRaw = (i, k, v) =>
    onChange(value.map((x, idx) => idx === i ? { ...x, [k]: v } : x));

  return (
    <div>
      {value.length === 0 && <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>None</div>}
      {value.map((ex, i) => (
        <div key={i} className={'exemption-card ' + (isActive(ex) ? 'active' : '')}>
          <div className="exemption-header">
            <span className="exemption-type">{ex.exemption}</span>
            {isActive(ex)
              ? <span className="exemption-chip active">● Active now</span>
              : <span className="exemption-chip inactive">Not covering NOW</span>}
          </div>
          <div className="field">
            <label>Type</label>
            <select value={ex.exemption} onChange={(e) => patchRaw(i, 'exemption', e.target.value)}>
              {['ADVERSE', 'BIG_DAY', 'SHORT_HAUL', 'YARD_MOVE', 'PERSONAL_USE'].map((t) =>
                <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Start (PDT)</label>
            <input
              type="datetime-local" step="60"
              value={utcToLocalInputInTz(ex.startTime, CYCLE_TZ)}
              onChange={(e) => patchLocalToUtc(i, 'startTime', e.target.value)}
            />
          </div>
          <div className="field">
            <label>End (PDT)</label>
            <input
              type="datetime-local" step="60"
              value={utcToLocalInputInTz(ex.endTime, CYCLE_TZ)}
              onChange={(e) => patchLocalToUtc(i, 'endTime', e.target.value)}
            />
          </div>
          <div style={{ textAlign: 'right', marginTop: 4 }}>
            <button className="btn danger" onClick={() => rm(i)}>Remove</button>
          </div>
        </div>
      ))}
      <button className="btn" onClick={add}>+ Add exemption</button>
    </div>
  );
}
