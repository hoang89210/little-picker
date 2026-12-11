// Landscape toggle: try native fullscreen + orientation lock (Android Chrome),
// otherwise fall back to a CSS "forced landscape" rotation of the whole app.
const KEY = 'lp_force_landscape';

function readPref(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
function writePref(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

let wanted = readPref();

export function viewportSize(): {w: number; h: number} {
  const vv = window.visualViewport;
  return {
    w: Math.round(vv && vv.width ? vv.width : window.innerWidth),
    h: Math.round(vv && vv.height ? vv.height : window.innerHeight),
  };
}

export function isForcedLandscape(): boolean {
  return document.documentElement.classList.contains('lp-forced-landscape');
}

export function applyLandscapeState() {
  const {w, h} = viewportSize();
  const el = document.documentElement;
  el.style.setProperty('--app-w', `${w}px`);
  el.style.setProperty('--app-h', `${h}px`);
  const realLandscape = w > h;
  // If the device really is landscape, never CSS-rotate (avoids double rotation).
  const forced = wanted && !realLandscape;
  el.classList.toggle('lp-forced-landscape', forced);
  el.dataset.orient = realLandscape || forced ? 'landscape' : 'portrait';
  window.dispatchEvent(new Event('lp-orient-changed'));
}

export function setForcedWanted(on: boolean) {
  wanted = on;
  writePref(on);
  applyLandscapeState();
  [60, 250, 600].forEach((ms) => window.setTimeout(applyLandscapeState, ms));
}

export async function requestLandscape(): Promise<void> {
  const doc = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    const req = doc.requestFullscreen || doc.webkitRequestFullscreen;
    if (req && !document.fullscreenElement) {
      await Promise.resolve(req.call(doc)).catch(() => {});
    }
  } catch {
    /* ignore */
  }
  let locked = false;
  try {
    const so = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    if (so && typeof so.lock === 'function') {
      await so.lock('landscape');
      locked = true;
    }
  } catch {
    locked = false;
  }
  // Give the browser a moment to rotate; if still portrait, use CSS fallback.
  await new Promise((r) => window.setTimeout(r, locked ? 500 : 0));
  const {w, h} = viewportSize();
  if (w <= h) setForcedWanted(true);
  else applyLandscapeState();
}

export function exitLandscape(): void {
  setForcedWanted(false);
  try {
    const so = screen.orientation as ScreenOrientation & {unlock?: () => void};
    so?.unlock?.();
  } catch {
    /* ignore */
  }
  try {
    const d = document as Document & {webkitExitFullscreen?: () => void};
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    else d.webkitExitFullscreen?.();
  } catch {
    /* ignore */
  }
}
