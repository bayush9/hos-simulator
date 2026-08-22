import React, { useMemo, useRef, useState } from 'react';
import moment from 'moment-timezone';
import { EVENT_COLOR, EVENT_TYPES } from '../constants/eventTypes.js';

const EVENT_NAME = EVENT_TYPES.reduce((acc, t) => { acc[t.code] = t.name; return acc; }, {});

function fmtDuration(mins) {
  if (mins < 1)  return '<1 min';
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
import {
  dayIdInTz, fmtInTz, startOfDayUtcIso, endOfDayUtcIso, minutesBetween,
  utcToLocalInputInTz, localInputInTzToUtc
} from '../utils/timeMath.js';

const DAY_MIN = 24 * 60;

export default function EventTimeline({
  eventList,
  onChange,
  cycleTimezone,
  simulatedNow
}) {
  const [sel, setSel] = useState(null);
  const [addingEvent, setAddingEvent] = useState(false);

  // The library uses simulatedNow (or real now) as the end of the last open
  // event, so the timeline must too — and it caps how far into the future you
  // may place an event.
  const nowIso = useMemo(
    () => simulatedNow || moment.utc().format('YYYY-MM-DDTHH:mm:ss'),
    [simulatedNow]
  );

  const days = useMemo(
    () => groupByDay(eventList, cycleTimezone, nowIso),
    [eventList, cycleTimezone, nowIso]
  );

  const isFrozen = !!simulatedNow;

  const commitDrag = (evtIdx, newIso) => {
    // Clamp so no event start moves past NOW
    if (newIso > nowIso) newIso = nowIso;
    onChange(patchEvent(eventList, evtIdx, { eventStartedAt: newIso }));
  };

  return (
    <div className="timeline-wrap">
      <div className="timeline-hint">
        <div>Drag the left edge of an event to move when it started. Click an event to edit.</div>
        <div className="legend">
          {EVENT_TYPES.map((t) => (
            <div key={t.code} className="item">
              <div className="swatch" style={{ background: t.color }} />
              <span>{t.name}</span>
            </div>
          ))}
        </div>
      </div>

      {days.map((day) => (
        <DayStrip
          key={day.dayId}
          day={day}
          eventList={eventList}
          onCommitDrag={commitDrag}
          selected={sel}
          setSelected={setSel}
          cycleTimezone={cycleTimezone}
          nowIso={nowIso}
          isFrozen={isFrozen}
        />
      ))}

      <div className="row" style={{ marginTop: 4 }}>
        <button className="btn" onClick={() => { setAddingEvent(true); setSel(null); }}>+ Add event</button>
      </div>

      {addingEvent && (
        <AddEventForm
          cycleTimezone={cycleTimezone}
          nowIso={nowIso}
          onCancel={() => setAddingEvent(false)}
          onAdd={(newEvent) => {
            onChange([...eventList, newEvent]);
            setAddingEvent(false);
          }}
        />
      )}

      {sel != null && eventList[sel] && !addingEvent && (
        <SelectedEditor
          idx={sel}
          event={eventList[sel]}
          eventList={eventList}
          onChange={onChange}
          onClose={() => setSel(null)}
          cycleTimezone={cycleTimezone}
          nowIso={nowIso}
        />
      )}
    </div>
  );
}

/* --------------------------- day strip --------------------------- */

function DayStrip({ day, eventList, onCommitDrag, selected, setSelected, cycleTimezone, nowIso, isFrozen }) {
  const trackRef = useRef(null);
  const segments = day.segments;

  const dayStartUtc = startOfDayUtcIso(day.dayId, cycleTimezone);
  const nowMin = dayIdInTz(nowIso, cycleTimezone) === day.dayId
    ? Math.max(0, Math.min(DAY_MIN, minutesBetween(dayStartUtc, nowIso)))
    : null;
  const isFutureDay = day.dayId > dayIdInTz(nowIso, cycleTimezone);

  const startDrag = (evtIdx, e) => {
    e.preventDefault();
    e.stopPropagation();
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const onMove = (ev) => {
      const x = Math.max(0, Math.min(rect.width, ev.clientX - rect.left));
      const dayMinute = Math.round((x / rect.width) * DAY_MIN);
      const snapped = Math.round(dayMinute / 5) * 5;
      const newIso = moment.tz(day.dayId + 'T00:00:00', cycleTimezone)
        .add(snapped, 'minutes')
        .utc()
        .format('YYYY-MM-DDTHH:mm:ss');
      onCommitDrag(evtIdx, newIso);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <div className={'day' + (isFutureDay ? ' future' : '')}>
      <div className="day-header">
        <b>{day.dayId}</b>
        <span className="tz">{cycleTimezone}</span>
        <span style={{ flex: 1 }} />
        <span className="count">
          {segments.length === 0 ? 'no events' : `${segments.length} event${segments.length > 1 ? 's' : ''}`}
        </span>
      </div>
      <div className="day-body" ref={trackRef}>
        {nowMin != null && (
          <div
            className={'now-marker' + (isFrozen ? ' frozen' : '')}
            style={{ left: (nowMin / DAY_MIN) * 100 + '%' }}
            data-label={isFrozen ? 'YOU ARE HERE NOW' : 'NOW'}
            title={(isFrozen ? 'Frozen at ' : 'Live now: ') + fmtInTz(nowIso, cycleTimezone)}
          />
        )}
        {segments.map((s) => {
          const leftPct = (s.startMin / DAY_MIN) * 100;
          const widthPct = ((s.endMin - s.startMin) / DAY_MIN) * 100;
          const isSel = selected === s.eventIdx;
          const label = s.eventType.replace('_', ' ');
          const durMin = s.endMin - s.startMin;
          return (
            <div
              key={s.eventIdx}
              className={'evt' + (isSel ? ' selected' : '')}
              style={{
                left: leftPct + '%',
                width: widthPct + '%',
                background: EVENT_COLOR[s.eventType] || '#666'
              }}
              onClick={() => setSelected(s.eventIdx)}
            >
              {widthPct > 4 && <span className="evt-label">{label}</span>}
              {s.startMin > 0 && (
                <div className="evt-handle left" onMouseDown={(e) => startDrag(s.eventIdx, e)} />
              )}
              <div className="evt-tip">
                <div className="tip-title">
                  <span className="tip-swatch" style={{ background: EVENT_COLOR[s.eventType] || '#666' }} />
                  {EVENT_NAME[s.eventType] || s.eventType}
                </div>
                <div className="tip-row"><span>Duration</span><b>{fmtDuration(durMin)}</b></div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="axis">
        {Array.from({ length: 24 }).map((_, h) => <span key={h}>{String(h).padStart(2, '0')}</span>)}
      </div>
    </div>
  );
}

/* --------------------------- add event form --------------------------- */

function AddEventForm({ cycleTimezone, nowIso, onCancel, onAdd }) {
  const [eventType, setEventType] = useState('OFF_DUTY');
  // Seed the picker with the current time in cycleTimezone — the browser
  // would otherwise open at its own machine-local default.
  const [localTime, setLocalTime] = useState(() =>
    utcToLocalInputInTz(nowIso, cycleTimezone)
  );
  const [error, setError] = useState('');

  const maxLocal = utcToLocalInputInTz(nowIso, cycleTimezone);

  const handleAdd = () => {
    if (!localTime) { setError('Pick a date and time.'); return; }
    const utc = localInputInTzToUtc(localTime, cycleTimezone);
    if (utc > nowIso) { setError('Event cannot be in the future (past NOW).'); return; }
    onAdd({
      eventType,
      eventStartedAt: utc,
      timelogId: dayIdInTz(utc, cycleTimezone),
      timezone: cycleTimezone
    });
  };

  return (
    <div className="selected-editor">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <b>New event</b>
        <button className="btn" onClick={onCancel}>Cancel</button>
      </div>
      <div className="field">
        <label>Type</label>
        <select value={eventType} onChange={(e) => setEventType(e.target.value)}>
          {EVENT_TYPES.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label>Started (PST)</label>
        <input type="datetime-local" step="60"
               value={localTime}
               max={maxLocal}
               onChange={(e) => { setLocalTime(e.target.value); setError(''); }} />
      </div>
      {error && <div className="errbox" style={{ margin: '8px 0 0' }}>{error}</div>}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn primary" onClick={handleAdd}>Add</button>
      </div>
    </div>
  );
}

/* --------------------------- selected editor --------------------------- */

function SelectedEditor({ idx, event, eventList, onChange, onClose, cycleTimezone, nowIso }) {
  const localInput = utcToLocalInputInTz(event.eventStartedAt, cycleTimezone);
  const maxLocal   = utcToLocalInputInTz(nowIso, cycleTimezone);
  const [error, setError] = useState('');

  const handleTimeChange = (newLocal) => {
    const utc = localInputInTzToUtc(newLocal, cycleTimezone);
    if (utc > nowIso) { setError('Event cannot be past NOW.'); return; }
    setError('');
    onChange(patchEvent(eventList, idx, {
      eventStartedAt: utc,
      timelogId: dayIdInTz(utc, cycleTimezone)
    }));
  };

  return (
    <div className="selected-editor">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <b>Event #{idx + 1}</b>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
      <div className="field">
        <label>Type</label>
        <select value={event.eventType}
                onChange={(e) => onChange(patchEvent(eventList, idx, { eventType: e.target.value }))}>
          {EVENT_TYPES.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
        </select>
      </div>
      <div className="field">
        <label>Started (PST)</label>
        <input type="datetime-local" step="60"
               value={localInput}
               max={maxLocal}
               onChange={(e) => handleTimeChange(e.target.value)} />
      </div>
      {error && <div className="errbox" style={{ margin: '8px 0 0' }}>{error}</div>}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" onClick={() => onChange(duplicate(eventList, idx))}>Duplicate</button>
        <button className="btn danger" onClick={() => { onChange(remove(eventList, idx)); onClose(); }}>Remove</button>
      </div>
    </div>
  );
}

/* --------------------------- helpers --------------------------- */

function groupByDay(eventList, cycleTimezone, nowIso) {
  const sorted = [...eventList]
    .map((e, i) => ({ ...e, __idx: i }))
    .sort((a, b) => a.eventStartedAt < b.eventStartedAt ? -1 : 1);

  const byDay = new Map();
  for (let i = 0; i < sorted.length; i++) {
    const e = sorted[i];
    const dayId = dayIdInTz(e.eventStartedAt, cycleTimezone);
    if (!byDay.has(dayId)) byDay.set(dayId, []);
    const isLast = i === sorted.length - 1;
    byDay.get(dayId).push({ e, nextIso: sorted[i + 1]?.eventStartedAt, isLast });
  }

  // Always include the "today" strip (day of NOW), even if it has no events.
  const todayId = dayIdInTz(nowIso, cycleTimezone);
  if (!byDay.has(todayId)) byDay.set(todayId, []);

  const entries = [...byDay.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);

  return entries.map(([dayId, items]) => {
    const dayStartUtc = startOfDayUtcIso(dayId, cycleTimezone);
    const dayEndUtc   = endOfDayUtcIso(dayId, cycleTimezone);
    const segments = items.map(({ e, nextIso, isLast }) => {
      const startIso = e.eventStartedAt;
      let effectiveEnd;
      if (isLast) {
        effectiveEnd = dayIdInTz(nowIso, cycleTimezone) === dayId ? nowIso : dayEndUtc;
      } else {
        effectiveEnd = nextIso && dayIdInTz(nextIso, cycleTimezone) === dayId ? nextIso : dayEndUtc;
      }
      const startMin = Math.max(0, Math.min(DAY_MIN, minutesBetween(dayStartUtc, startIso)));
      const endMin   = Math.max(startMin + 1, Math.min(DAY_MIN, minutesBetween(dayStartUtc, effectiveEnd)));
      return {
        eventIdx: e.__idx,
        eventType: e.eventType,
        startIso,
        endIso: effectiveEnd === dayEndUtc ? null : effectiveEnd,
        startMin,
        endMin,
        isOpen: isLast && effectiveEnd === nowIso
      };
    });
    return { dayId, segments };
  });
}

function patchEvent(list, idx, patch) { return list.map((e, i) => i === idx ? { ...e, ...patch } : e); }
function duplicate(list, idx)         { const c = { ...list[idx] }; return [...list.slice(0, idx + 1), c, ...list.slice(idx + 1)]; }
function remove(list, idx)            { return list.filter((_, i) => i !== idx); }
