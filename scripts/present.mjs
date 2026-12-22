/**
 * Starts the presentation: a local server on port 5190 and a browser window set up for the talk.
 * The browser keeps its own profile, so nothing touches the player's saves in the normal browser.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const PORT = 5190;
const URL = `http://localhost:${PORT}/presentation.html`;
const up = () =>
  fetch(URL)
    .then((r) => r.ok)
    .catch(() => false);

// HUB answers live through the hosted server, the same one the published game uses.
const hub = /^VITE_ASSISTANT_WS_URL=(.+)$/m.exec(readFileSync('.env.game', 'utf8'))?.[1]?.trim();

if (!(await up())) {
  spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', '--configLoader', 'native', '--port', String(PORT), '--strictPort'],
    { stdio: 'inherit', env: { VITE_ASSISTANT_WS_URL: hub, ...process.env } },
  );
  for (let i = 0; i < 100 && !(await up()); i++) await wait(200);
}

const browser = [
  `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
  `${process.env['ProgramFiles(x86)']}/Google/Chrome/Application/chrome.exe`,
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
].find((p) => existsSync(p));

if (browser) {
  // Temporary files go beside the project: a full system drive makes the browser lose 3D.
  const temp = resolve('.kiln/tmp/present-temp');
  mkdirSync(temp, { recursive: true });
  spawn(
    browser,
    [
      `--user-data-dir=${resolve('.kiln/tmp/present-profile')}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--start-maximized',
      '--force_high_performance_gpu',
      '--autoplay-policy=no-user-gesture-required',
      // If the graphics driver resets mid-talk, the page may start 3D again at once.
      '--disable-domain-blocking-for-3d-apis',
      `--app=${URL}`,
    ],
    { detached: true, stdio: 'ignore', env: { ...process.env, TEMP: temp, TMP: temp } },
  ).unref();
} else console.log(`Open ${URL} in Chrome.`);
