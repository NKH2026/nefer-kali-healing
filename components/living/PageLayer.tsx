import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type PageScene from './pageScene';
import type { Tint } from './pageScene';
import './site.css';

/* Each page keeps the colour it is known for. First match wins. The last two: a vine down the whole page, and the ocean look. */
const LOOK: [RegExp, Tint, boolean?, boolean?][] = [
  [/^\/about/, [[0.18, 0.14, 0.03], [0.02, 0.12, 0.07]], true],
  [/^\/support/, [[0.2, 0.08, 0.02], [0.19, 0.03, 0.04]], true],
  [/^\/community$/, [[0.02, 0.15, 0.1], [0.03, 0.07, 0.17]], true],
  [/^\/community/, [[0.02, 0.15, 0.1], [0.03, 0.07, 0.17]]],
  [/^\/wisdom/, [[0.07, 0.05, 0.2], [0.11, 0.03, 0.16]]],
  [/^\/(sky-watch|cosmic)/, [[0.02, 0.04, 0.13], [0.07, 0.03, 0.14]], true],
  [/sea-moss/, [[0.01, 0.12, 0.16], [0.01, 0.06, 0.13]], false, true],
  [/womb|rohini|bush-tea/, [[0.19, 0.05, 0.06], [0.14, 0.05, 0.03]]],
  [/dream|uatchet/, [[0.06, 0.05, 0.2], [0.03, 0.05, 0.13]]],
  [/gully|healing-guides/, [[0.05, 0.13, 0.05], [0.1, 0.08, 0.03]]],
  [/cashew|creosote/, [[0.19, 0.12, 0.03], [0.09, 0.05, 0.03]]],
  [/./, [[0.13, 0.1, 0.03], [0.03, 0.08, 0.05]]],
];

/** Pages with a look of their own: the homepage, the womb ritual, the two sky pages and the admin area. */
const own = (p: string) => p === '/' || p.startsWith('/womb-ritual') || p.startsWith('/living-sky') || p.startsWith('/sky-watch') || p.startsWith('/admin');

/** Backdrop for every other public page. */
export default function PageLayer() {
  const { pathname } = useLocation();
  const off = own(pathname);
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<PageScene | null>(null), loading = useRef(false), path = useRef(pathname);
  const [live, setLive] = useState(false);
  const [plain, setPlain] = useState(false); // flat titles only if the animation cannot run
  path.current = pathname;

  const enter = () => {
    const main = document.querySelector('main'), [, tint, long, ocean] = LOOK.find(([re]) => re.test(path.current))!;
    if (main) scene.current?.enter(main, tint, !!long, !!ocean);
  };

  useEffect(() => {
    // On inner pages the sun is already resting in the bar.
    const dock = document.getElementById('nav-sun-dock'); if (dock && pathname !== '/') dock.style.opacity = '1';
    if (off) { scene.current?.sleep(); return; }
    if (scene.current) enter();
    else if (!loading.current) {
      loading.current = true;
      const late = window.setTimeout(() => setPlain(true), 12000);
      (async () => {
        try {
          const [{ default: Scene }, { loadFont }] = await Promise.all([import('./pageScene'), import('../quiz/glyphs')]);
          await loadFont();
          if (!canvas.current) return;
          scene.current = new Scene(canvas.current, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
          canvas.current.addEventListener('webglcontextlost', () => { setLive(false); setPlain(true); }, { once: true });
          clearTimeout(late); setPlain(false); setLive(true);
          if (!own(path.current)) enter();
        } catch (err) { setPlain(true); console.warn('Pages are showing without their animated layer:', err); }
      })();
    }
    const main = document.querySelector('main'); if (!main) return;
    let t = 0; const seen = new MutationObserver(() => { clearTimeout(t); t = window.setTimeout(() => scene.current?.sync(), 60); });
    seen.observe(main, { childList: true, subtree: true });
    return () => { clearTimeout(t); seen.disconnect(); };
  }, [pathname, off]);

  useEffect(() => () => { scene.current?.dispose(); scene.current = null; }, []);
  useEffect(() => { document.documentElement.classList.toggle('nk-live', live && !off); document.documentElement.classList.toggle('nk-wait', !live && !plain && !off); }, [live, plain, off]);

  return <div hidden={off}><canvas ref={canvas} className="nk-canvas" aria-hidden="true" /><div className="nk-veil" aria-hidden="true" /></div>;
}

/** Page container: carries the shared look on public pages and leaves the admin area alone. */
export const SiteMain: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  return <main className={`overflow-x-clip${own(pathname) ? '' : ' nk'}`}>{children}</main>;
};
