#!/usr/bin/env node
// Fetches the N most recently published versions of @truckxinc/truckx-hos
// straight from its registry (GitHub Packages) and vendors each one's
// source files into src/vendor/hos/<version>/. The version dropdown then
// discovers whatever's in that folder via import.meta.glob (src/hos/versions.js)
// — there is no hardcoded version list anywhere.
//
// Runs automatically before `npm run dev` / `npm run build` (see the
// predev/prebuild scripts in package.json), so the dropdown always reflects
// whatever is actually published right now. Re-run manually any time with:
//   npm run fetch:hos-versions
//
// Resilient by design: this uses the SAME npm auth as `npm install` (your
// ~/.npmrc token for npm.pkg.github.com). If the registry is unreachable or
// the token lacks permission, it warns and leaves whatever was already
// vendored in place rather than failing the dev/build pipeline.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, readFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = '@truckxinc/truckx-hos';
const FILES = ['index.js', 'hosUsa.js', 'common.js', 'helper.js'];
const PIN_COUNT = Number(process.env.HOS_VENDOR_COUNT) || 5;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(REPO_ROOT, 'src', 'vendor', 'hos');

function npmJson(args) {
  const out = execFileSync('npm', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(out);
}

function compareSemver(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function currentInstalledVersion() {
  try {
    const pkgPath = path.join(REPO_ROOT, 'node_modules', '@truckxinc', 'truckx-hos', 'package.json');
    return JSON.parse(readFileSync(pkgPath, 'utf8')).version;
  } catch {
    return null;
  }
}

function isFullyVendored(version) {
  const dir = path.join(VENDOR_DIR, version);
  return existsSync(dir) && FILES.every((f) => existsSync(path.join(dir, f)));
}

function vendorVersion(version) {
  const tmp = mkdtempSync(path.join(tmpdir(), 'hos-fetch-'));
  try {
    execFileSync('npm', ['pack', `${PACKAGE}@${version}`, '--pack-destination', tmp, '--silent'], {
      stdio: ['ignore', 'ignore', 'pipe']
    });
    const tarball = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
    if (!tarball) throw new Error('npm pack produced no tarball');
    execFileSync('tar', ['-xzf', tarball, '-C', tmp], { cwd: tmp, stdio: ['ignore', 'ignore', 'pipe'] });

    const destDir = path.join(VENDOR_DIR, version);
    mkdirSync(destDir, { recursive: true });
    for (const f of FILES) {
      copyFileSync(path.join(tmp, 'package', f), path.join(destDir, f));
    }
    return true;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  let allVersions;
  try {
    allVersions = npmJson(['view', PACKAGE, 'versions', '--json']);
    if (!Array.isArray(allVersions)) allVersions = [allVersions];
  } catch (err) {
    console.warn(
      `[fetch-hos-versions] Could not reach the registry for ${PACKAGE} (${err.message.split('\n')[0]}).\n` +
      `[fetch-hos-versions] Leaving src/vendor/hos/ as-is — the dropdown will show whatever was vendored last.`
    );
    return;
  }

  const current = currentInstalledVersion();
  const sorted = [...allVersions].sort(compareSemver).reverse();
  const pinned = sorted.filter((v) => v !== current).slice(0, PIN_COUNT);

  mkdirSync(VENDOR_DIR, { recursive: true });

  // Prune anything vendored that fell out of the current top-N (or is now
  // the installed "current" version, which loads straight from node_modules).
  for (const existing of readdirSync(VENDOR_DIR, { withFileTypes: true })) {
    if (existing.isDirectory() && !pinned.includes(existing.name)) {
      rmSync(path.join(VENDOR_DIR, existing.name), { recursive: true, force: true });
      console.log(`[fetch-hos-versions] pruned ${existing.name} (no longer in top ${PIN_COUNT})`);
    }
  }

  for (const version of pinned) {
    if (isFullyVendored(version)) {
      console.log(`[fetch-hos-versions] ${version} already vendored, skipping`);
      continue;
    }
    try {
      vendorVersion(version);
      console.log(`[fetch-hos-versions] vendored ${version}`);
    } catch (err) {
      console.warn(`[fetch-hos-versions] failed to vendor ${version}: ${err.message.split('\n')[0]}`);
    }
  }

  console.log(
    `[fetch-hos-versions] done — current=${current || 'unknown'}, pinned=[${pinned.join(', ')}]`
  );
}

main();
