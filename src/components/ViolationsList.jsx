import React from 'react';
import moment from 'moment-timezone';

/**
 * Rich violation UI.  Groups the raw library `errorList` entries into cards
 * that show what rule broke, when, on which duty status, and by how much.
 * Meta info comes from truckx-hos/hosUsa.js:
 *   MAX_CYCLE_LIMIT  — 70/8 cycle exceeded
 *   MAX_SHIFT_TIME   — 14-hour on-duty window exceeded
 *   MAX_DRIVE_TIME   — 11-hour drive limit exceeded
 *   BREAK_REQ        — 30-minute break required past 8h drive
 */

const META = {
  MAX_CYCLE_LIMIT: {
    label: 'Cycle limit exceeded',
    hint:  '70-hour, 8-day cycle cap reached',
    color: '#d0342c',
    icon:  IconCycle,
  },
  MAX_SHIFT_TIME: {
    label: 'Shift limit exceeded',
    hint:  '14-hour on-duty window exceeded',
    color: '#d97706',
    icon:  IconShift,
  },
  MAX_DRIVE_TIME: {
    label: 'Drive limit exceeded',
    hint:  '11-hour driving cap reached',
    color: '#d0342c',
    icon:  IconDrive,
  },
  BREAK_REQ: {
    label: '30-min break required',
    hint:  'More than 8 hours since last valid break',
    color: '#fbb500',
    icon:  IconBreak,
  }
};

const UNKNOWN = {
  label: 'Violation',
  hint:  'Unknown rule',
  color: '#6b7280',
  icon:  IconGeneric,
};

export default function ViolationsList({ violations, cycleTimezone }) {
  const count = violations.length;

  if (count === 0) {
    return (
      <div className="v-panel">
        <div className="v-header ok">
          <IconCheck />
          <div>
            <div className="v-title">No violations</div>
            <div className="v-sub">The event list satisfies all active HOS rules.</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="v-panel">
      <div className="v-header">
        <div className="v-badge">{count}</div>
        <div>
          <div className="v-title">{count === 1 ? '1 violation' : `${count} violations`}</div>
          <div className="v-sub">Grouped by the event that triggered the rule.</div>
        </div>
      </div>
      <div className="v-list">
        {violations.map((v, i) => {
          const meta = META[v.errorCode] || UNKNOWN;
          const Icon = meta.icon;
          return (
            <div key={i} className="v-card">
              <div className="v-icon" style={{ background: meta.color + '18', color: meta.color }}>
                <Icon />
              </div>
              <div className="v-body">
                <div className="v-row-top">
                  <span className="v-label" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                  {typeof v.errorMinutes === 'number' && v.errorMinutes > 0 && (
                    <span className="v-overdue">Overdue by {formatMins(v.errorMinutes)}</span>
                  )}
                </div>
                <div className="v-hint">{v.errorMessage || meta.hint}</div>
                <div className="v-meta">
                  <span className="v-code">{v.errorCode}</span>
                  <span className="v-dot">·</span>
                  <span>{v.eventType.replace('_', ' ')}</span>
                  <span className="v-dot">·</span>
                  <span className="mono">{fmtInTz(v.eventStartedAt, cycleTimezone)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function fmtInTz(iso, tz) {
  return moment.utc(iso).tz(tz).format('YYYY-MM-DD HH:mm');
}
function formatMins(m) {
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  const mm = Math.round(m % 60);
  return mm === 0 ? `${h}h` : `${h}h ${mm}m`;
}

/* ---------------- icons ---------------- */
function IconCheck() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}
function IconCycle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 4v6h-6" /><path d="M20.49 15A9 9 0 1 1 5.64 5.64L23 10" />
    </svg>
  );
}
function IconShift() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
function IconDrive() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2" />
      <circle cx="6.5" cy="16.5" r="2.5" /><circle cx="16.5" cy="16.5" r="2.5" />
    </svg>
  );
}
function IconBreak() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8h1a4 4 0 0 1 0 8h-1" /><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
      <line x1="6" y1="1" x2="6" y2="4" /><line x1="10" y1="1" x2="10" y2="4" /><line x1="14" y1="1" x2="14" y2="4" />
    </svg>
  );
}
function IconGeneric() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}
