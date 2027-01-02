import React, { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import { mount } from '../components/sky/app.js';
import '../components/sky/sky.css';

/** The nine grahas where they stand right now, on a wheel people can turn and travel through time. */
const LivingSky: React.FC = () => {
  const box = useRef<HTMLDivElement>(null), go = useRef(useNavigate());
  const focus = (useLocation().state as { graha?: string } | null)?.graha; // the planet touched on the homepage
  useEffect(() => mount(box.current!, path => go.current(path), { focus }), []);
  return (
    <>
      <SEOHead
        title="The Living Sky: Where the Nine Grahas Stand Today"
        description="See the Sun, Moon, planets, Rahu and Ketu where they stand right now in the sidereal zodiac of Jyotish, with their signs, nakshatras and retrograde dates."
        canonicalUrl="/living-sky"
      />
      <div className="sky sky-page" ref={box} />
    </>
  );
};

export default LivingSky;
