import {createRoot} from 'react-dom/client';
import App from './App';

// Keep the app sized to the *visible* viewport. On phones (esp. iOS Safari / in-app
// browsers) 100vh/100vw can stay at the old portrait size after rotating, so we write
// the real visible size into CSS variables on every resize / orientation change.
function syncViewport() {
  const vv = window.visualViewport;
  const w = Math.round(vv && vv.width ? vv.width : window.innerWidth);
  const h = Math.round(vv && vv.height ? vv.height : window.innerHeight);
  const el = document.documentElement;
  el.style.setProperty('--app-w', `${w}px`);
  el.style.setProperty('--app-h', `${h}px`);
  el.dataset.orient = w > h ? 'landscape' : 'portrait';
}
const syncViewportSoon = () => {
  syncViewport();
  window.setTimeout(syncViewport, 60);
  window.setTimeout(syncViewport, 250);
  window.setTimeout(syncViewport, 600);
};
syncViewport();
window.addEventListener('resize', syncViewportSoon);
window.addEventListener('orientationchange', syncViewportSoon);
window.addEventListener('pageshow', syncViewportSoon);
window.visualViewport?.addEventListener('resize', syncViewportSoon);

const root = createRoot(document.getElementById('root')!);

root.render(
  <div
    style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: 'var(--app-w, 100vw)',
      height: 'var(--app-h, 100vh)',
      overflow: 'hidden',
    }}>
    <App />
  </div>,
);
