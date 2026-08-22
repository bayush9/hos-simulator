import LZString from 'lz-string';

const HASH_KEY = 's';

export function encodeState(state) {
  try {
    return LZString.compressToEncodedURIComponent(JSON.stringify(state));
  } catch {
    return '';
  }
}

export function decodeState(hash) {
  if (!hash) return null;
  const m = hash.match(new RegExp(`${HASH_KEY}=([^&]+)`));
  if (!m) return null;
  try {
    return JSON.parse(LZString.decompressFromEncodedURIComponent(m[1]));
  } catch {
    return null;
  }
}

export function readStateFromLocation() {
  const raw = window.location.hash.replace(/^#/, '');
  return decodeState(raw);
}

export function writeStateToLocation(state) {
  const enc = encodeState(state);
  const next = `#${HASH_KEY}=${enc}`;
  if (window.location.hash !== next) {
    // replaceState so we don't flood history
    history.replaceState(null, '', next);
  }
}
