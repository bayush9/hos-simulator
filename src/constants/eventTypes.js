// Muted palette — chosen to read cleanly on white without looking neon.
// If your brand ever adds an official event-color set, swap here.
export const EVENT_TYPES = [
  { code: 'OFF_DUTY',      name: 'Off Duty',       color: '#8b95a6' },
  { code: 'SLEEPER_BERTH', name: 'Sleeper Berth',  color: '#a690ce' },
  { code: 'DRIVING',       name: 'Driving',        color: '#47a889' },
  { code: 'ON_DUTY',       name: 'On Duty',        color: '#d99450' },
  { code: 'YARD',          name: 'Yard Move',      color: '#eab663' },
  { code: 'PERSONAL',      name: 'Personal Conv.', color: '#6aabd8' },
  { code: 'WELL_WAIT',     name: 'Well Wait',      color: '#94a3b8' }
];

export const EVENT_COLOR = EVENT_TYPES.reduce((acc, e) => {
  acc[e.code] = e.color;
  return acc;
}, {});
