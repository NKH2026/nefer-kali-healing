import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Body, Illumination, MoonPhase } from 'astronomy-engine';
import SEOHead from '../components/SEOHead';
import WombPreview from '../components/home/WombPreview';
import Newsletter from '../components/home/Newsletter';
import type HomeScene from '../components/home/homeScene';
import { openPathQuiz } from '../components/quiz/PathQuiz';
import { getOrganizationSchema, getWebsiteSchema } from '../lib/schema';
import { supabase } from '../lib/supabase';
import { calculateCosmicData } from '../utils/astrology';
import { KEYS, place } from '../components/sky/ephemeris.js';
import { GRAHAS } from '../components/sky/grahas.js';
import '../components/home/home.css';

type Product = { id: string; title: string; slug: string; price: number; category: string; featured_image_url: string; is_sold_out: boolean; inventory_quantity: number | null };
type Post = { id: string; title: string; category: string; slug: string };

const SEEKING = [
  ['My cycle', 'Your womb, the moon and your herbs', '/womb-ritual'],
  ['Rest and ritual', 'Plant guides from our library', '/healing-guides'],
  ['Daily nourishment', 'Getting to know sea moss', '/guides/sea-moss'],
  ['Spiritual study', 'The planets and lunar mansions', '/sky-watch'],
  ['Read our blogs', 'Articles on herbs and spirit', '/wisdom'],
];

const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

/** A short name for a card: listing titles carry search phrases after a divider. */
const shortTitle = (t: string) => t.split(/\s[|–-]\s|\s-(?=\S)/)[0].trim();

/** In-stock items in the shop's own order, with no single category crowding out the rest. */
function pick(all: Product[]) {
  // Chaparral stays in the shop but is not promoted here while its safety review is open.
  const ok = all.filter(p => !p.is_sold_out && p.inventory_quantity !== 0 && !/chaparral|creosote/i.test(p.title));
  const count: Record<string, number> = {}, first = ok.filter(p => (count[p.category] = (count[p.category] ?? 0) + 1) <= 3);
  return [...first, ...ok.filter(p => !first.includes(p))].slice(0, 6);
}

/** Lets a button fill with gold from the point it is touched. */
const fromTouch = (e: React.PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`); e.currentTarget.style.setProperty('--y', `${e.clientY - r.top}px`);
};
const Go: React.FC<{ to: string; gold?: boolean; children: React.ReactNode }> = ({ to, gold, children }) => (
  <Link to={to} className={`nh-btn${gold ? ' nh-gold' : ''}`} onPointerEnter={fromTouch} onPointerDown={fromTouch}><span>{children}</span></Link>
);

const TINT: Record<string, [number[], number[]]> = {
  womb: [[0.1, 0.02, 0.2], [0.05, 0.015, 0.16]],
  night: [[0, 0, 0], [0.012, 0.01, 0.004]], amber: [[0.15, 0.1, 0.025], [0.05, 0.06, 0.03]], olive: [[0.2, 0.15, 0.03], [0.02, 0.13, 0.09]],
  leaf: [[0.03, 0.12, 0.05], [0.08, 0.07, 0.06]], deep: [[0.015, 0.03, 0.1], [0.03, 0.02, 0.08]], forest: [[0.02, 0.15, 0.1], [0.03, 0.07, 0.18]],
  oxblood: [[0.2, 0.1, 0.02], [0.2, 0.03, 0.04]], indigo: [[0.06, 0.05, 0.2], [0.12, 0.03, 0.17]],
};

const Home: React.FC = () => {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  const [plain, setPlain] = useState(false); // show flat titles only if the animation cannot run
  const [products, setProducts] = useState<Product[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const sky = useMemo(() => {
    const now = new Date(), angle = MoonPhase(now), data = calculateCosmicData(now);
    const planets = KEYS.map(key => ({ key, ...GRAHAS[key as keyof typeof GRAHAS], ...place(key, now.getTime()) }));
    return { planets, angle, name: PHASES[Math.round(angle / 45) % 8], lit: Math.round(Illumination(Body.Moon, now).phase_fraction * 100), mansion: data.moonNakshatra.name, full: data.nextFullMoon.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }) };
  }, []);

  useEffect(() => {
    supabase.from('products').select('id, title, slug, price, category, featured_image_url, is_sold_out, inventory_quantity').eq('status', 'active').eq('published', true).order('sort_order', { ascending: true })
      .then(({ data }) => data && setProducts(pick(data as Product[])));
    supabase.from('blog_posts').select('id, title, category, slug').eq('published', true).order('created_at', { ascending: false }).limit(4)
      .then(({ data }) => data && setPosts(data as Post[]));
  }, []);

  useEffect(() => {
    let gone = false, scene: HomeScene | null = null;
    const late = window.setTimeout(() => setPlain(true), 12000);
    const $ = (s: string) => root.current!.querySelector(s) as HTMLElement;
    const all = (s: string) => Array.from(root.current!.querySelectorAll(s)) as HTMLElement[];
    (async () => {
      try {
        const [{ default: Scene }, { loadFont }] = await Promise.all([import('../components/home/homeScene'), import('../components/quiz/glyphs')]);
        await loadFont();
        if (gone || !root.current || !canvas.current) return;
        scene = new Scene(canvas.current, {
          root: root.current, hero: $('.nh-hero'), sun: $('.nh-sun'), moon: $('.nh-moon'),
          heads: all('[data-living]').map(el => ({ el, text: el.textContent!, ivory: el.tagName === 'H1', cap: el.tagName === 'H1' ? 190 : 120 })),
          sections: all('[data-tint]').map(el => ({ el, tint: TINT[el.dataset.tint!] })),
        }, sky.angle / 360, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        canvas.current.addEventListener('webglcontextlost', () => { setLive(false); setPlain(true); }, { once: true });
        clearTimeout(late); setPlain(false); setLive(true);
      } catch (err) { setPlain(true); console.warn('Homepage is showing without its animated layer:', err); }
    })();
    return () => { gone = true; clearTimeout(late); scene?.dispose(); };
  }, []);

  return (
    <>
      <SEOHead
        title="Holistic Healing & Spiritual Education"
        description="Nefer Kali Healing provides accessible spiritual education and natural wellness through Kemetic, Orisha, and Vedic wisdom. Shop herbal tinctures, teas, and join our community."
        keywords={['holistic healing', 'herbal medicine', 'Kemetic spirituality', 'natural wellness', 'spiritual education', 'herbal tinctures', 'sea moss', 'bobinsana', 'justicia secunda']}
        url="/"
        schema={[getOrganizationSchema(), getWebsiteSchema()]}
      />
      <div ref={root} className={`nh${live ? ' nh-live' : plain ? '' : ' nh-wait'}`}>
        <canvas ref={canvas} className="nh-canvas" aria-hidden="true" />
        <div className="nh-veil" aria-hidden="true" />

        <section className="nh-hero" data-tint="night">
          <div className="nh-sun" aria-hidden="true" />
          <h1 data-living>Nefer Kali Healing</h1>
          <p className="nh-under">&amp; Spiritual Education</p>
          <p className="nh-say">Plants, planets and ancestral wisdom, shared by a nonprofit community.</p>
          <div className="nh-acts">
            <button className="nh-btn nh-gold" onClick={openPathQuiz}><span>Find my path</span></button>
            <Go to="/offerings">Offerings</Go>
          </div>
        </section>

        <section data-tint="amber">
          <h2 data-living>What are you seeking?</h2>
          <ul className="nh-seek">
            {SEEKING.map(([name, line, to]) => (
              <li key={name}><Link to={to} onPointerEnter={fromTouch} onPointerDown={fromTouch}><b>{name}</b><span>{line}</span></Link></li>
            ))}
          </ul>
        </section>

        <section data-tint="womb" id="womb" className="nh-wombs">
          <h2 data-living>Womb Ritual</h2>
          <WombPreview />
        </section>

        <section data-tint="olive" id="journey">
          <h2 data-living>Our Journey</h2>
          <p>Our mission is to provide accessible spiritual education and natural wellness to underserved communities through the synthesis of Kemetic, Orisha, and Vedic wisdom.</p>
          <Go to="/about">Read our story</Go>
        </section>

        <section data-tint="leaf" id="wellness">
          <h2 data-living>Sacred Botanical Remedies</h2>
          <div className="nh-goods">
            {products.map(p => (
              <Link key={p.id} to={`/offerings/${p.slug}`}>
                <img src={p.featured_image_url || '/assets/blood_bush_tea.png'} alt="" loading="lazy" decoding="async" />
                <b>{shortTitle(p.title)}</b><span>{p.price ? `$${Number(p.price).toFixed(2)}` : 'Contact us'}</span>
              </Link>
            ))}
          </div>
          <Go to="/offerings">See all offerings</Go>
        </section>

        <section data-tint="deep">
          <h2 data-living>Tonight’s Moon</h2>
          <div className="nh-moon" aria-hidden="true" />
          <p className="nh-phase">{sky.name}</p>
          <p>{sky.lit}% lit, passing through {sky.mansion}. The next full moon is {sky.full}.</p>
          <div className="nh-planets">
            <h3>Where the planets are right now</h3>
            <ul>{sky.planets.map(p => (
              <li key={p.key}><Link to="/living-sky" state={{ graha: p.key }} style={{ '--c': p.color } as React.CSSProperties}>
                <b>{p.name}</b><strong>{p.degree}° {p.sign}</strong>{p.note && <em>{p.note}</em>}
              </Link></li>
            ))}</ul>
          </div>
          <div className="nh-acts nh-two"><Go to="/living-sky" gold>Open the living sky</Go><Go to="/sky-watch">Open the sky watch</Go></div>
        </section>

        <section data-tint="forest" id="community">
          <h2 data-living>Unity Circle</h2>
          <p>Join the Unity Circle. Monthly gatherings, shared rituals, and a support network dedicated to collective evolution and soulful connection.</p>
          <Go to="/community">Join the circle</Go>
        </section>

        <section data-tint="oxblood" id="support">
          <h2 data-living>Support Mission</h2>
          <p>Support our nonprofit foundation. Your contributions help fund community workshops, herbal distributions, and the preservation of sacred indigenous knowledge.</p>
          <Go to="/support">Support the mission</Go>
        </section>

        <section data-tint="indigo" id="wisdom">
          <h2 data-living>Healing Wisdom</h2>
          <ul className="nh-seek nh-posts">
            {posts.map(p => <li key={p.id}><Link to={`/wisdom/${p.slug}`} onPointerEnter={fromTouch} onPointerDown={fromTouch}><b>{p.title}</b><span>{p.category || 'Wisdom'}</span></Link></li>)}
          </ul>
          <Go to="/wisdom">Read all articles</Go>
          <Newsletter />
        </section>
      </div>
    </>
  );
};

export default Home;
