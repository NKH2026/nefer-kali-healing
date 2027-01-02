import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import { mount } from '../components/sky/watch.js';
import '../components/sky/sky.css';

/** The Moon as she is right now, with the tithi, nakshatras, and the next new and full moons. */
const SkyWatch: React.FC = () => {
  const box = useRef<HTMLDivElement>(null), go = useRef(useNavigate());
  useEffect(() => mount(box.current!, (path, state) => go.current(path, { state })), []);
  return (
    <>
      <SEOHead
        title="Cosmic Sky Watch: Today’s Tithi, Nakshatra and Moon Phase"
        description="See the Moon as she is right now, with today’s tithi, the nakshatras of the Sun and Moon, and the next new and full moons."
        canonicalUrl="/sky-watch"
      />
      <div className="sky sky-page watch" ref={box} />
    </>
  );
};

export default SkyWatch;
