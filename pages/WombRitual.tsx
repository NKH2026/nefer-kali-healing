import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import { mount } from '../components/womb/app.js';
import '../components/womb/womb.css';

/** The cycle wheel with Kali at its center. data-clarity-mask keeps session recordings from seeing anyone's cycle. */
const WombRitual: React.FC = () => {
  const box = useRef<HTMLDivElement>(null), go = useRef(useNavigate());
  useEffect(() => mount(box.current!, path => go.current(path)), []);
  return (
    <>
      <SEOHead
        title="Your Womb Ritual: Cycle Phases, Moons and Herbs"
        description="Meet each phase of your cycle with Kali. Find your day, see tonight's moon, learn the story of each herb and follow a guided tea ritual."
        canonicalUrl="/womb-ritual"
      />
      <div className="womb" ref={box} data-clarity-mask="true" />
    </>
  );
};

export default WombRitual;
