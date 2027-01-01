import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type QuizScene from './scene';
import { trackEvent } from '../../lib/analytics';
import { DEFAULTS, STRAIGHT_TO_BLOGS, loadBlogs, loadConfig, loadItems, match, matchBlogs, type Answers, type Blog, type Item, type QuizConfig } from './config';
import { Keep, Picks, Reads } from './Results';
import './pathQuiz.css';

/*
 * "Find My Path" quiz.
 * Answers live only in component state: nothing about them is saved, sent or tracked.
 * Microsoft Clarity records sessions on this site. Masking hides text but not which
 * button was tapped, so recording is stopped for the rest of the page view on opening.
 * Counts sent to Google Analytics say only that the quiz was opened, finished, left
 * (and at which question number) or clicked through. They never include an answer.
 * Wording, product sign-off and matching rules live in config.ts.
 */

type Link = { label: string; to: string };

function links(a: Answers): Link[] {
  // Flagged or skipped: no products and no preparation or dosage guides.
  if (a.safety !== 'no') return [
    { label: 'Read the Wisdom articles', to: '/wisdom' },
    { label: 'Explore the sky', to: '/sky-watch' },
    { label: 'Join the community', to: '/community' },
  ];
  const all: Record<string, Link> = {
    learn: { label: 'Open the healing library', to: '/healing-guides' },
    shop: { label: 'See the offerings', to: '/offerings' },
    community: { label: 'Join the community', to: '/community' },
  };
  const first = all[a.first] ? a.first : 'learn';
  return [all[first], ...Object.entries(all).filter(([k]) => k !== first).map(([, v]) => v)];
}

const stopRecording = () => { try { (window as any).clarity?.('stop'); } catch { /* analytics is optional */ } };
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const headlineRoom = (share = 0.33) => Math.max(150, Math.min(400, window.innerHeight * share));

/** Progress is told by the moon: a thin crescent at the first question, full at the last. */
const Moon: React.FC<{ index: number; state: 'done' | 'now' | 'next' }> = ({ index, state }) => {
  const x = 9 - (18 * (index + 1)) / DEFAULTS.steps.length;
  return (
    <svg viewBox="-12 -12 24 24" className={`pq-moon pq-moon-${state}`}>
      <circle r="9" />
      <path d={`M0 -9 A9 9 0 0 1 0 9 A${Math.abs(x)} 9 0 0 ${x > 0 ? 0 : 1} 0 -9Z`} />
    </svg>
  );
};

/** The quiz is optional, so if it ever fails it disappears instead of taking the page with it. */
export class QuizBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  declare props: { children: React.ReactNode };
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Any button on the site can open the quiz with this. */
export const openPathQuiz = () => window.dispatchEvent(new Event('path-quiz-open'));

export default function PathQuiz({ onNavigate, home = false, path: path0 = '' }: { onNavigate: (to: string) => void; home?: boolean; path?: string }) {
  const [open, setOpen] = useState(false);
  const [inHero, setInHero] = useState(home);
  const [tucked, setTucked] = useState(false);
  const [step, setStep] = useState(-1);
  const [answers, setAnswers] = useState<Answers>({});
  const [config, setConfig] = useState<QuizConfig>(DEFAULTS);
  const [items, setItems] = useState<Item[] | null>(null);
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [mode, setMode] = useState<'loading' | 'live' | 'plain'>('loading');
  const panel = useRef<HTMLDivElement>(null), opener = useRef<HTMLElement | null>(null), canvas = useRef<HTMLCanvasElement>(null);
  const title = useRef<HTMLHeadingElement>(null), sun = useRef<HTMLDivElement>(null), name = useRef<HTMLDivElement>(null);
  const scene = useRef<QuizScene | null>(null), timer = useRef(0);

  const STEPS = config.steps;
  const welcome = step < 0, done = step >= STEPS.length, s = STEPS[step];
  const path = done ? config.paths[answers.intent] ?? config.paths.skip : null;
  const found = done && items ? match(answers, config, items) : { picks: [], offFormat: false };
  // They came straight here from the first question, so the safety question was never asked.
  const quick = done && !answers.safety;
  const reads = done ? matchBlogs(quick ? { ...answers, safety: 'no' } : answers, config, blogs) : [];
  const places = done ? links(answers) : [];
  const where = useRef(-1); where.current = step;
  const heading = welcome ? null : done ? path!.name : s.title;

  const close = useCallback(() => {
    if (where.current < DEFAULTS.steps.length) trackEvent('quiz_close', { question: where.current + 1 });
    clearTimeout(timer.current); setOpen(false); setPicked(null); setStep(-1); setAnswers({});
    setTimeout(() => opener.current?.focus(), 0);
  }, []);
  const restart = () => { setStep(-1); setAnswers({}); };
  const begin = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    stopRecording(); setStep(-1); setAnswers({}); setOpen(true); trackEvent('quiz_start');
    // If either fails, the quiz still works with its built-in wording and no product suggestions.
    Promise.all([loadConfig(), loadItems()]).then(([c, i]) => { if (where.current < 0) setConfig(c); else setConfig(o => ({ ...o, products: c.products, blogs: c.blogs })); setItems(i); }).catch(() => setItems([]));
    loadBlogs().then(setBlogs).catch(() => setBlogs([]));
  }, []);

  useEffect(() => { window.addEventListener('path-quiz-open', begin); return () => window.removeEventListener('path-quiz-open', begin); }, [begin]);
  useEffect(() => { window.dispatchEvent(new CustomEvent('path-quiz-state', { detail: open })); }, [open]);
  // On phones the floating button would sit on the words, so it steps away while reading down
  // the page and returns on the way back up. The menu always has it too.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 700px)').matches) return;
    const shop = window.location.pathname === '/offerings';
    let last = window.scrollY; setTucked(!shop);
    const move = () => { const y = window.scrollY; if (Math.abs(y - last) < 12) return; setTucked(y > last || (y < 60 && !shop)); last = y; };
    window.addEventListener('scroll', move, { passive: true });
    return () => window.removeEventListener('scroll', move);
  }, [path0]);
  // The homepage opening has its own button, so the floating one waits until people scroll past it.
  useEffect(() => {
    if (!home) { setInHero(false); return; }
    const check = () => {
      const form = document.querySelector('.nh-letter')?.getBoundingClientRect(); // and steps aside for the newsletter form
      setInHero(window.scrollY < window.innerHeight * 0.8 || (!!form && form.top < window.innerHeight * 0.9));
    };
    check(); window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, [home]);

  // The 3D scene loads only when someone opens the quiz.
  useEffect(() => {
    if (!open) return;
    let gone = false; setMode('loading');
    (async () => {
      try {
        const [{ default: Scene }, { loadFont }] = await Promise.all([import('./scene'), import('./glyphs')]);
        await loadFont();
        if (gone || !canvas.current) return;
        scene.current = new Scene(canvas.current, reduced());
        DEFAULTS.steps.slice(0, 2).forEach(q => scene.current!.prewarm(q.title));
        // Phones can reclaim graphics memory; fall back to plain text rather than a blank page.
        canvas.current.addEventListener('webglcontextlost', () => setMode('plain'), { once: true });
        setMode('live');
      } catch { if (!gone) setMode('plain'); }
    })();
    const onSize = () => {
      const sc = scene.current; if (!sc) return;
      sc.resize(); const h = sc.refit(headlineRoom());
      if (h && title.current) title.current.style.height = `${h}px`;
    };
    window.addEventListener('resize', onSize);
    return () => { gone = true; window.removeEventListener('resize', onSize); scene.current?.dispose(); scene.current = null; };
  }, [open]);

  useLayoutEffect(() => {
    const sc = scene.current; if (!open || mode !== 'live' || !sc) return;
    sc.logo(sun.current!, name.current!, step);
    const h = sc.setHeadline(heading, heading ? title.current : null, headlineRoom(done || s?.hint ? 0.27 : 0.33));
    if (h && title.current) title.current.style.height = `${h}px`;
    if (STEPS[step + 1]) sc.prewarm(STEPS[step + 1].title);
    if (step === STEPS.length - 1) sc.prewarm(config.paths[answers.intent]?.name || '');
  }, [open, mode, step, heading]);
  useEffect(() => { if (open && done) trackEvent('quiz_complete'); }, [open, done]);

  useEffect(() => {
    if (!open) return;
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab') return;
      const f = panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),summary');
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === title.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = old; window.removeEventListener('keydown', onKey); };
  }, [open, close]);

  useEffect(() => { if (open) { panel.current?.scrollTo(0, 0); title.current?.focus({ preventScroll: true }); } }, [open, step]);

  const choose = (value: string, e: React.MouseEvent<HTMLButtonElement>, then?: () => void) => {
    if (picked) return;
    stopRecording(); // again, in case the recorder finished loading after the quiz opened
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    e.currentTarget.style.setProperty('--x', `${x - r.left}px`);
    e.currentTarget.style.setProperty('--y', `${y - r.top}px`);
    setPicked(value); scene.current?.tap(x, y);
    timer.current = window.setTimeout(() => {
      if (then) return then();
      if (step >= 0) setAnswers(a => ({ ...a, [STEPS[step].key]: value }));
      setStep(n => step === 0 && STRAIGHT_TO_BLOGS.includes(value) ? STEPS.length : n + 1); setPicked(null);
    }, reduced() ? 0 : 900);
  };

  const skip = () => { if (picked) return; setAnswers(a => ({ ...a, [s.key]: 'skip' })); setStep(n => n + 1); };
  const go = (to: string, kind: string) => { trackEvent('quiz_result_click', { kind }); close(); onNavigate(to); };

  if (!open) return inHero ? null : (
    <button className={`pq-launch pq-launch-small${tucked ? ' pq-tucked' : ''}`} tabIndex={tucked ? -1 : 0} onClick={begin}><span>Find my path</span></button>
  );

  const option = (value: string, label: string, i: number, then?: () => void) => (
    <button key={value} style={{ '--i': i } as React.CSSProperties} disabled={!!picked && picked !== value}
      className={`pq-option${picked === value ? ' pq-picked' : ''}`}
      aria-pressed={!welcome && !done ? answers[s.key] === value : undefined}
      onClick={e => choose(value, e, then)}><span>{label}</span></button>
  );

  return (
    <div className={`pq pq-${mode}${welcome ? ' pq-welcome' : ''}`} role="dialog" aria-modal="true" aria-labelledby="pq-title" ref={panel} data-clarity-mask="true">
      <canvas ref={canvas} className="pq-canvas" aria-hidden="true" />
      <div className="pq-bar">
        {welcome ? <span /> : <button className="pq-small" onClick={() => setStep(quick ? 0 : step - 1)} disabled={!!picked}>Back</button>}
        {welcome ? <span /> : (
          <span className="pq-progress" role="img" aria-label={done ? 'Finished' : `Question ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((q, i) => <Moon key={q.key} index={i} state={i < step ? 'done' : i === step ? 'now' : 'next'} />)}
          </span>
        )}
        <button className="pq-small" onClick={close}>Close</button>
      </div>

      <div className="pq-logo" role="img" aria-label="Nefer Kali Healing">
        <div className="pq-sun" ref={sun} /><div className="pq-name" ref={name}><span aria-hidden="true">Nefer Kali Healing</span></div>
      </div>

      <div className={`pq-stage${picked ? ' pq-leaving' : ''}`} key={step}>
        {welcome
          ? <h2 className="pq-lead" id="pq-title" ref={title} tabIndex={-1}>Find what’s calling you</h2>
          : <h2 className="pq-title" id="pq-title" ref={title} tabIndex={-1}>{heading}</h2>}
        {!welcome && !done && s.hint && <p className="pq-hint">{s.hint}</p>}
        {done && <p className="pq-hint">{path!.why}</p>}
        {quick && <p className="pq-hint">These are for learning, not medical advice. Please talk with a health professional before taking any herbs.</p>}
        {done && !quick && answers.safety !== 'no' && (
          <p className="pq-hint">Please talk with a health professional before taking any herbs. These places don’t involve taking anything.</p>
        )}
        {done && answers.first !== 'shop' && <Reads blogs={reads} onOpen={slug => go(`/wisdom/${slug}`, 'article')} />}
        {done && <Picks {...found} answers={answers} onOpen={slug => go(`/offerings/${slug}`, 'product')} />}
        {done && answers.first === 'shop' && <Reads blogs={reads} onOpen={slug => go(`/wisdom/${slug}`, 'article')} />}
        <div className={`pq-options${!welcome && !done && s.options.length > 3 ? ' pq-grid' : ''}`}>
          {welcome && option('start', 'Find my path', 0)}
          {!welcome && !done && s.options.map(([v, l], i) => option(v, l, i))}
          {done && places.map((l, i) => option(l.to, l.label, i, () => go(l.to, 'page')))}
        </div>
        {!welcome && !done && s.key !== 'safety' && <button className="pq-small pq-again" onClick={skip} disabled={!!picked}>Skip this question</button>}
        {quick && <button className="pq-small pq-again" onClick={() => setStep(1)}>Keep going to see offerings too</button>}
        {done && <Keep path={path!} picks={found.picks} blogs={reads} links={places} />}
        {done && <button className="pq-small pq-again" onClick={restart}>Clear my answers and start over</button>}
      </div>
    </div>
  );
}
