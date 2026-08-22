import React from 'react';
import ViolationsList from './ViolationsList.jsx';

export default function ResultsPanel({ visuals, result, error, cycleTimezone }) {
  if (error) {
    return <div className="errbox">Error: {String(error?.message || error)}</div>;
  }
  if (!result || !visuals) {
    return <div className="errbox">No result yet</div>;
  }

  const { drive, duty, cycle, circular } = visuals;
  const violations = collectViolations(result);

  return (
    <div>
      <div className="stats">
        <Tile label="Drive left" value={drive.completedHours} sub={`${drive.totalHours} max`} tone={warnTone(drive.progress)} />
        <Tile label="Shift left" value={duty.completedHours}  sub={`${duty.totalHours} max`}  tone={warnTone(duty.progress)} />
        <Tile label="Cycle left" value={cycle.completedHours} sub={`${cycle.totalHours} max`} tone={warnTone(cycle.progress)} />
        <Tile label={circular.name || 'Break'} value={circular.breakIn || circular.completedHours} sub="&nbsp;" tone="ok" />
      </div>
      <ViolationsList violations={violations} cycleTimezone={cycleTimezone} />
    </div>
  );
}

function Tile({ label, value, sub, tone }) {
  return (
    <div className={'tile ' + (tone || '')}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      <div className="sub" dangerouslySetInnerHTML={{ __html: sub }} />
    </div>
  );
}

function warnTone(pct) {
  if (pct == null || Number.isNaN(pct)) return '';
  if (pct <= 10) return 'danger';
  if (pct <= 25) return 'warn';
  return 'ok';
}

function collectViolations(result) {
  const out = [];
  for (const e of result.stateChangeList || []) {
    if (!e.errorList || e.errorList.length === 0) continue;
    for (const err of e.errorList) {
      out.push({
        eventStartedAt: e.eventStartedAt,
        eventType: e.eventType,
        errorCode: err.errorCode,
        errorMessage: err.errorMessage,
        errorMinutes: err.errorMinutes,
        region: err.region
      });
    }
  }
  return out;
}
