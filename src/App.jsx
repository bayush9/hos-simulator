import React, { useEffect, useMemo, useRef, useState } from 'react';
import moment from 'moment-timezone';
import ControlsPanel from './components/ControlsPanel.jsx';
import EventTimeline from './components/EventTimeline.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';
import { runScan } from './hos/runScan.js';
import { HOS_VERSION_OPTIONS, DEFAULT_HOS_VERSION } from './hos/versions.js';
import { SEED, buildSeed } from './data/seed.js';
import { readStateFromLocation, writeStateToLocation } from './utils/urlState.js';

const CURRENT_LIB_VERSION =
  // eslint-disable-next-line no-undef
  typeof __HOS_VERSION__ !== 'undefined' ? __HOS_VERSION__ : '?';

export default function App() {
  const initial = useMemo(() => readStateFromLocation() || SEED, []);

  const [simulatedNow, setSimulatedNow] = useState(initial.simulatedNow ?? SEED.simulatedNow);
  const [lastDay,       setLastDay]     = useState(initial.lastDay ?? '');
  const [hosSettings,   setHosSettings] = useState(initial.hosSettings ?? SEED.hosSettings);
  const [exemptions,    setExemptions]  = useState(initial.exemptions ?? []);
  const [eventList,     setEventList]   = useState(initial.eventList ?? SEED.eventList);
  const [hosVersion,    setHosVersion]  = useState(initial.hosVersion ?? DEFAULT_HOS_VERSION);

  const payload = useMemo(() => ({
    simulatedNow: simulatedNow || null,
    lastDay,
    hosSettings,
    prevDayInfo: null,
    exemptions,
    eventList,
    version: hosVersion
  }), [simulatedNow, lastDay, hosSettings, exemptions, eventList, hosVersion]);

  // Persist to URL so a bad case is one link
  useEffect(() => {
    writeStateToLocation({ simulatedNow, lastDay, hosSettings, exemptions, eventList, hosVersion });
  }, [simulatedNow, lastDay, hosSettings, exemptions, eventList, hosVersion]);

  // Ticking clock, only in real-now mode.  Both drives the header display AND
  // forces scan re-run so drive/shift-left tiles decrement each second.
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    if (simulatedNow) return;                  // frozen — no ticks
    const id = setInterval(() => setNowTick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [simulatedNow]);

  // runScan is async (the selected library version loads via dynamic
  // import), so it can't live in a plain useMemo. A sequence ref guards
  // against a slow-loading older version's response landing after a newer
  // request already resolved.
  const [scan, setScan] = useState({ result: null, visuals: null, error: null, sortedEventList: [] });
  const scanSeq = useRef(0);
  useEffect(() => {
    const seq = ++scanSeq.current;
    let cancelled = false;
    runScan(payload).then((next) => {
      if (cancelled || seq !== scanSeq.current) return;
      setScan(next);
    });
    return () => { cancelled = true; };
  }, [payload, nowTick]);                       // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    history.replaceState(null, '', window.location.pathname);
    const fresh = buildSeed();                 // rebuild against today, not module-load
    setSimulatedNow(fresh.simulatedNow);
    setLastDay('');
    setHosSettings(fresh.hosSettings);
    setExemptions([]);
    setEventList(fresh.eventList);
    setHosVersion(DEFAULT_HOS_VERSION);
  };

  const shareUrl = async () => {
    try { await navigator.clipboard.writeText(window.location.href); } catch { /* ignore */ }
  };

  return (
    <div className="app">
      <div className="app-brand">
        <img
          src={`${import.meta.env.BASE_URL}truckx-logo.png`}
          alt="TruckX"
          onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.nextElementSibling.style.display = 'inline'; }}
        />
        <span style={{ display: 'none' }} className="brand-fallback">TRUCKX</span>
        <div className="brand-meta">
          <div className="brand-app">HOS Simulator</div>
          <div className="brand-ver">
            <span>truckx-hos</span>
            <select
              className="version-select"
              value={hosVersion}
              onChange={(e) => setHosVersion(e.target.value)}
              title="Replay this scan against a different library version"
            >
              {HOS_VERSION_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id === 'current' ? `v${CURRENT_LIB_VERSION} (current)` : `v${v.label}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="pane left">
        <ControlsPanel
          simulatedNow={simulatedNow} setSimulatedNow={setSimulatedNow}
          lastDay={lastDay} setLastDay={setLastDay}
          hosSettings={hosSettings} setHosSettings={setHosSettings}
          exemptions={exemptions} setExemptions={setExemptions}
          onReset={reset}
          onShareUrl={shareUrl}
        />
      </div>

      <div className="pane center">
        <EventTimeline
          eventList={eventList}
          onChange={setEventList}
          cycleTimezone={hosSettings.cycleTimezone}
          simulatedNow={simulatedNow}
        />
        <ResultsPanel
          visuals={scan.visuals}
          result={scan.result}
          error={scan.error}
          cycleTimezone={hosSettings.cycleTimezone}
        />
        <div className="footer-strip">
          <span>{eventList.length} events · {exemptions.length} exemptions</span>
          <span className="mono">cycleType={hosSettings.cycleType}</span>
        </div>
      </div>
    </div>
  );
}
