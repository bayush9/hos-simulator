# HOS Simulator

Testing tool for the `@truckxinc/truckx-hos` `scanAllStates` function. Lets
you replay HOS calculations at any point in the past — the reference "now"
that the library uses internally is intercepted and replaced, without
forking the library.

## Screenshots

Live mode — real wall-clock, event timeline, drive/shift/cycle tiles:

![Live mode](docs/screenshots/live.png)

Frozen at a past moment — pill turns red, timeline shows the amber
"YOU ARE HERE NOW" marker where the scan cuts off:

![Frozen mode](docs/screenshots/frozen.png)

## How time-travel works

The library's "now" enters through two paths in `truckx-hos/helper.js`:

- `moment.utc()` in `getUtcNowF()` (open event end-time)
- `new Date()` in `getTzNowDateF()` (today check for `lastDay`)

`src/time/timeTravel.js` wraps the scan in `withSimulatedNow(iso, fn)`:

- sets `moment.now = () => t` — official moment override
- installs `@sinonjs/fake-timers` with `toFake: ['Date']`
- restores both after the callback

`setTimeout` / `setInterval` are not faked, so React keeps rendering.

## Setup

Consumes the sibling `../truckx-hos` folder via `file:../truckx-hos`. No
GitHub Packages auth needed.

```bash
cd ../truckx-hos && npm install --omit=dev
cd ../hos-simulator && npm install
npm run dev
```

To pull from GitHub Packages instead, change the dep to `^1.0.49` in
`package.json` and put a global `~/.npmrc` in place.

## Payload

`scanAllStates` accepts these knobs; the UI exposes all of them:

- Event list — timeline editor with drag / add / edit
- Cycle type — USA 60/7, USA 70/8, CAL 80/8, ALK 70/7, etc.
- Cargo type — Property, Passenger, Oil & Gas
- Exemption flags — Adverse driving, Extend shift, Short-haul, Over-size
- lastDay override
- Exemption entries (ADVERSE, BIG_DAY, SHORT_HAUL, YARD_MOVE, PERSONAL_USE)
- Simulated now — frozen ISO timestamp or null for real wall-clock

`prevDayInfo` is passed as `null`; the library then initializes a fresh
cycle. Add a compact `prevDayInfo` picker if you need to reproduce bugs
that depend on prior-day duty history.

## Timezone

Fixed to `America/Los_Angeles` (PST/PDT). All datetime inputs display and
accept Pacific time; storage is UTC bare-ISO (`YYYY-MM-DDTHH:mm:ss`). The
library uses `cycleTimezone` to bucket events into day boundaries and to
count the rolling cycle — running the simulator in the driver's home zone
matters for correctness.

## Sharing test cases

Full UI state is serialized (lz-string) into the URL hash on every change.
Copy the URL to reproduce a bug.

## Structure

```
src/
  App.jsx
  time/timeTravel.js       # moment.now + @sinonjs/fake-timers wrapper
  hos/runScan.js           # scan wrapper — filters future events, clones settings
  components/
    TimeControl.jsx        # unified live/frozen pill
    EventTimeline.jsx      # per-day drag editor
    ControlsPanel.jsx      # sidebar
    ResultsPanel.jsx       # drive/shift/cycle tiles
    ViolationsList.jsx     # per-rule violation cards
  utils/timeMath.js        # PDT ↔ UTC helpers
  data/seed.js             # dynamic seed — anchors to today
  constants/               # cycle types, event types, cargo types
public/truckx-logo.png     # brand asset
```

## Stack

Vite, React 18, moment-timezone, @sinonjs/fake-timers, lz-string.
