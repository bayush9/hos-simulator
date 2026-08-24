// Registry of selectable @truckxinc/truckx-hos versions — fully dynamic,
// nothing hardcoded here.
//
// "current" always resolves to the live, linked package in node_modules
// (whatever `npm install` last resolved from the registry).
//
// Every other entry is discovered from whatever version folders actually
// exist under src/vendor/hos/<version>/ at build/dev time. Those folders are
// populated by scripts/fetch-hos-versions.mjs, which queries the npm
// (GitHub Packages) registry for the N most recently published versions and
// vendors each one's source — see that script, and the predev/prebuild
// hooks in package.json that run it automatically. Nobody edits this file
// to add a version.
//
// import.meta.glob is Vite's supported way to do this: it statically scans
// matching files at build time and returns { path: () => import(path) } for
// each, so unselected versions stay out of the initial bundle.
const hosUsaLoaders = import.meta.glob('../vendor/hos/*/hosUsa.js');
const indexLoaders = import.meta.glob('../vendor/hos/*/index.js');

function versionFromPath(p) {
  // '../vendor/hos/1.0.48/hosUsa.js' -> '1.0.48'
  const m = p.match(/\/vendor\/hos\/([^/]+)\//);
  return m ? m[1] : null;
}

function compareSemver(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pb[i] || 0) - (pa[i] || 0); // descending
    if (diff !== 0) return diff;
  }
  return 0;
}

const VENDORED_VERSIONS = Object.keys(hosUsaLoaders)
  .map(versionFromPath)
  .filter((v) => v && indexLoaders[`../vendor/hos/${v}/index.js`])
  .sort(compareSemver);

export const DEFAULT_HOS_VERSION = 'current';

// Ordered newest-first for the dropdown. "current"'s label is filled in by
// the caller with the actual linked version number (App.jsx / __HOS_VERSION__).
export const HOS_VERSION_OPTIONS = [
  { id: 'current', label: 'current' },
  ...VENDORED_VERSIONS.map((v) => ({ id: v, label: v }))
];

const moduleCache = new Map();

function pickBuildFns(mod) {
  const { buildDriveAction, buildDutyAction, buildCurrentCycle, buildCircularAction } = mod;
  return { buildDriveAction, buildDutyAction, buildCurrentCycle, buildCircularAction };
}

async function loadCurrent() {
  const [{ scanAllStates }, buildFns] = await Promise.all([
    import('@truckxinc/truckx-hos/hosUsa.js'),
    import('@truckxinc/truckx-hos')
  ]);
  return { scanAllStates, ...pickBuildFns(buildFns) };
}

async function loadVendored(version) {
  const hosUsaPath = `../vendor/hos/${version}/hosUsa.js`;
  const indexPath = `../vendor/hos/${version}/index.js`;
  const [{ scanAllStates }, buildFns] = await Promise.all([
    hosUsaLoaders[hosUsaPath](),
    indexLoaders[indexPath]()
  ]);
  return { scanAllStates, ...pickBuildFns(buildFns) };
}

/**
 * Resolve a version id to its { scanAllStates, buildDriveAction, ... } module,
 * loading (and caching) it on first use. Falls back to "current" for an
 * unknown/no-longer-vendored id so a stale shared URL never hard-fails.
 */
export async function loadHosVersion(versionId) {
  const id = versionId === 'current' || hosUsaLoaders[`../vendor/hos/${versionId}/hosUsa.js`]
    ? versionId
    : DEFAULT_HOS_VERSION;

  if (moduleCache.has(id)) return moduleCache.get(id);
  const promise = (id === 'current' ? loadCurrent() : loadVendored(id)).catch((err) => {
    moduleCache.delete(id); // don't cache a failed load — allow retry
    throw err;
  });
  moduleCache.set(id, promise);
  return promise;
}
