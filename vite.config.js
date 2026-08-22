import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Pull the linked @truckxinc/truckx-hos version at build/dev time so the
// simulator's header can show which library it's actually running.
function readHosVersion() {
  try {
    const p = resolve('node_modules/@truckxinc/truckx-hos/package.json');
    return JSON.parse(readFileSync(p, 'utf8')).version;
  } catch {
    return 'unknown';
  }
}

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  define: {
    __HOS_VERSION__: JSON.stringify(readHosVersion())
  }
});
