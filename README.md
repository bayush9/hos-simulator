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

Consumes `@truckxinc/truckx-hos` from GitHub Packages. You need a
`~/.npmrc` with:

```
//npm.pkg.github.com/:_authToken=<a GitHub PAT with read:packages,
                                    authorized for SSO on the truckxinc org>
@truckxinc:registry=https://npm.pkg.github.com/
```

Then:

```bash
npm install
npm run dev
```

`npm install`/`npm run dev`/`npm run build` all also fetch the version
dropdown's pinned entries from that same registry — see "Comparing library
versions" below. If that PAT is missing `read:packages` (or isn't SSO-authorized
for the org), you'll see `403 permission_denied: read_package`; regenerate the
token rather than reusing an old install-only one.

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

## Comparing library versions

The header's version dropdown replays the *exact same payload* — same events,
settings, exemptions, simulated now — through a different published build of
`@truckxinc/truckx-hos`. It's fully dynamic: nothing about which versions
appear is hardcoded anywhere in the source.

- **current** — whatever's actually resolved into `node_modules` by the
  `@truckxinc/truckx-hos` line in `package.json`. Bump that, `npm install`,
  reload — this entry updates itself.
- **everything else** — the N most recently *published* versions on the
  registry as of the last `npm run dev` / `npm run build`, auto-fetched by
  `scripts/fetch-hos-versions.mjs` (`predev`/`prebuild` hooks in
  `package.json`, or run it directly with `npm run fetch:hos-versions`).
  It queries `npm view @truckxinc/truckx-hos versions --json`, downloads each
  version's tarball with `npm pack`, and vendors the four files the scan
  actually needs (`index.js`, `hosUsa.js`, `common.js`, `helper.js`) into
  `src/vendor/hos/<version>/` — gitignored, regenerated fresh every run, and
  pruned back down to N each time so it never accumulates stale versions.
  `src/hos/versions.js` discovers whatever's in that folder via Vite's
  `import.meta.glob` — no manifest, no manual list to edit. `N` defaults to 5;
  override with `HOS_VENDOR_COUNT=10 npm run fetch:hos-versions`.

Switching versions re-runs the scan and refreshes the drive/shift/cycle tiles
and violations list against the newly selected library — useful for checking
whether a regression was introduced between two releases. Each version's code
loads lazily (dynamic `import()`), so unselected versions never cost anything
until picked, and switching back to one already viewed is instant.

If the registry is unreachable or the token lacks `read:packages` permission,
the fetch script warns and leaves whatever was vendored last in place rather
than failing `dev`/`build`.

## Sharing test cases

Full UI state is serialized (lz-string) into the URL hash on every change.
Copy the URL to reproduce a bug.

## Structure

```
src/
  App.jsx
  time/timeTravel.js       # moment.now + @sinonjs/fake-timers wrapper
  hos/runScan.js           # scan wrapper — filters future events, clones settings
  hos/versions.js          # version registry — discovers vendored versions via import.meta.glob
  vendor/hos/<version>/    # gitignored — auto-fetched snapshots of registry versions
  components/
    TimeControl.jsx        # unified live/frozen pill
    EventTimeline.jsx      # per-day drag editor
    ControlsPanel.jsx      # sidebar
    ResultsPanel.jsx       # drive/shift/cycle tiles
    ViolationsList.jsx     # per-rule violation cards
  utils/timeMath.js        # PDT ↔ UTC helpers
  data/seed.js             # dynamic seed — anchors to today
  constants/               # cycle types, event types, cargo types
scripts/fetch-hos-versions.mjs  # pulls N newest versions from the registry into src/vendor/hos/
public/truckx-logo.png     # brand asset
```

## Stack

Vite, React 18, moment-timezone, @sinonjs/fake-timers, lz-string.
