import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

/** Name, place on the picture, Kali's words. The order matches the phases on the womb ritual page. */
const PHASES: [string, number, number, string][] = [
  ['Menstrual', 50, 84.9, 'Come into the dark, daughter. Nothing is asked of you here.'],
  ['Follicular', 11.6, 49.9, 'Do you feel that stirring? That is you, returning.'],
  ['Ovulation', 50, 14.8, 'Stand in your full light. Let yourself be seen.'],
  ['Luteal', 88.4, 49.9, 'Slow down, beloved. Finish what matters.'],
];
const SIZES = '(min-width: 1000px) 540px, 100vw';
const set = (n: string) => `/womb/${n}-s.webp 720w, /womb/${n}.webp 1280w`;

/** A taste of the womb ritual page: Kali wakes as she scrolls into view, and each moon shares her words for that phase. */
const WombPreview: React.FC = () => {
  const box = useRef<HTMLDivElement>(null);
  const [awake, setAwake] = useState(false);
  const [phase, setPhase] = useState<number | null>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setAwake(true); io.disconnect(); } }, { threshold: 0.55 });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  return (
    <div className="nh-womb">
      <div ref={box} className={`nh-kali${awake ? ' awake' : ''}`}>
        <img src="/womb/asleep-s.webp" srcSet={set('asleep')} sizes={SIZES} width={640} height={704} alt="Kali at the center of the four moons of the cycle" loading="lazy" decoding="async" />
        <img src="/womb/awake-s.webp" srcSet={set('awake')} sizes={SIZES} width={640} height={704} alt="" loading="lazy" decoding="async" />
        {PHASES.map(([name, x, y], i) => (
          <button key={name} type="button" aria-pressed={phase === i} onClick={() => { setPhase(i); setAwake(true); }} style={{ left: `${x}%`, top: `${y}%` }}><span>{name}</span></button>
        ))}
      </div>
      <div className="nh-womb-words">
        <div aria-live="polite">
          {phase === null
            ? <p key="all" className="nh-quote">Touch a moon.</p>
            : <p key={phase} className="nh-quote">{PHASES[phase][3]}</p>}
        </div>
        <p>Find your day in your cycle, meet the herbs for each phase and follow a guided tea ritual.</p>
        <Link to="/womb-ritual" state={{ phase }} className="nh-btn nh-gold"><span>Enter the womb ritual</span></Link>
      </div>
    </div>
  );
};

export default WombPreview;
