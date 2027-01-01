import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import { FORMATS, guessFormat, loadItems, locked, type Format, type Item } from '../components/quiz/config';
import './compare.css';

/*
 * Side by side facts from the product pages: what it is, what is in it, how it is prepared,
 * what it costs, whether it is available and its warnings. It leaves benefits out on purpose,
 * because the project brief rules out comparing how well products work.
 */

const GROUPS: [Format, string][] = [['seamoss', 'Sea moss'], ['tea', 'Teas'], ['extract', 'Extracts']];
const MOST = 3;

const GUIDES: Record<string, string> = {
  'balance-women-s-health-poly-herbal-extract': 'balance-tincture',
  'cashew-bark-extract-anacardium-occidentale': 'cashew-bark',
  'dream-elixir-lucid-dreaming-tincture': 'dream-elixir',
  'gully-root-extract-amanu-guinea-hen-weed': 'gully-root',
  'het-her-womb-plus-poly-herbal-menstrual-support': 'het-her-womb-plus-extract',
  'het-her-womb-plus-tea-1-5oz': 'het-her-womb-plus-tea',
  'blood-bush-extract-het-her-womb-st-john-s-bush-extract': 'het-her-womb-tincture',
  'rohini-Traditional-women-s-fertility-wellness-tincture': 'rohini-tincture',
  'st-lucian-sea-moss-trio-bundle-12-oz-full-spectrum': 'sea-moss',
  'St-Johns-Bush': 'st-johns-bush-tea',
  'uatchet-blue-vervain-black-reishi-mushroom-extract': 'uatchet',
};

/** Shown in full: directions carry dose limits, and those must not need an extra tap. */
const Words: React.FC<{ text: string; none: string }> = ({ text, none }) => text ? <>{text}</> : <span className="cmp-none">{none}</span>;

const ROWS: [string, (i: Item) => React.ReactNode][] = [
  ['Price', i => i.price ? `${i.from ? 'From ' : ''}$${i.price.toFixed(2)}` : 'Contact us'],
  ['Availability', i => i.inStock ? 'In stock' : 'Sold out'],
  ['Sizes', i => i.sizes.length ? <ul>{i.sizes.map(s => <li key={s.name}>{s.name}, ${s.price.toFixed(2)}{s.inStock ? '' : ' (sold out)'}</li>)}</ul> : 'One size'],
  ['What it is', i => FORMATS[guessFormat(i)].about],
  ['Ingredients', i => <Words text={i.ingredients} none="Not listed yet. Please ask us." />],
  ['How to prepare', i => <Words text={i.use} none="Not listed yet. Please ask us." />],
  ['Warnings', i => i.warnings || <span className="cmp-none">None are listed, which does not mean there are none. Please ask us first.</span>],
];

const Compare: React.FC = () => {
  const [params, setParams] = useSearchParams();
  // Kept here so a tap answers at once; the address is updated alongside so a comparison can be shared.
  const [view, setView] = useState({ kind: params.get('kind'), items: params.get('items') });
  const show = (kind: string, items: string | null) => {
    setView({ kind, items });
    setParams(items === null ? { kind } : { kind, items }, { replace: true, preventScrollReset: true });
  };
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { loadItems().then(all => setItems(all.filter(i => !i.digital && !locked(i.slug)))).catch(() => setFailed(true)); }, []);

  const all = items || [];
  const groups = GROUPS.filter(([g]) => all.filter(i => guessFormat(i) === g).length > 1);
  const kind = groups.find(([g]) => g === view.kind)?.[0] ?? groups[0]?.[0];
  const choices = all.filter(i => guessFormat(i) === kind);
  const chosen = view.items === null
    ? [...choices].sort((a, b) => Number(b.inStock) - Number(a.inStock)).slice(0, 2)
    : choices.filter(i => view.items!.split(',').includes(i.slug)).slice(0, MOST);

  const toggle = (slug: string) => {
    const now = chosen.map(i => i.slug);
    const next = now.includes(slug) ? now.filter(s => s !== slug) : [...now, slug];
    show(kind!, next.join(','));
  };

  return (
    <>
      <SEOHead title="Compare Offerings" description="Compare our sea moss, teas and extracts side by side: ingredients, preparation, sizes, prices, availability and warnings." url="/compare" />
      <div className="min-h-screen pt-32 pb-24 cmp">
        <header>
          <h1 data-living>Compare Offerings</h1>
          <p>Ingredients, preparation, price and warnings, side by side.</p>
        </header>

        {failed && <p role="alert">The offerings did not load. Please refresh the page, or <Link to="/offerings">see them all here</Link>.</p>}
        {!failed && !items && <p role="status">Loading the offerings…</p>}
        {items && !kind && <p>There is nothing to compare right now. <Link to="/offerings">See all offerings</Link>.</p>}

        {kind && (
          <>
            <div className="cmp-kinds" role="group" aria-label="Kind of offering">
              {groups.map(([g, label]) => <button key={g} aria-pressed={g === kind} onClick={() => show(g, null)}>{label}</button>)}
            </div>

            <fieldset className="cmp-pick">
              <legend>Choose up to {MOST}</legend>
              {choices.map(i => {
                const on = chosen.includes(i);
                return (
                  <label key={i.slug} className={on ? 'cmp-on' : ''}>
                    <input type="checkbox" checked={on} disabled={!on && chosen.length >= MOST} onChange={() => toggle(i.slug)} />{i.name}
                  </label>
                );
              })}
            </fieldset>

            {chosen.length === 0 ? <p>Choose an offering above to begin.</p> : (
              <div className="cmp-scroll" tabIndex={0} role="region" aria-label="Comparison">
                <table style={{ '--n': chosen.length } as React.CSSProperties}>
                  <thead>
                    <tr>{chosen.map(i => (
                      <th key={i.slug} scope="col">
                        <Link to={`/offerings/${i.slug}`}>{i.image && <img src={i.image} alt="" loading="lazy" />}<span>{i.name}</span></Link>
                      </th>
                    ))}</tr>
                  </thead>
                  {ROWS.map(([label, show]) => (
                    <tbody key={label} className={label === 'Warnings' ? 'cmp-warn' : undefined}>
                      <tr><th scope="rowgroup" colSpan={chosen.length}><span>{label}</span></th></tr>
                      <tr>{chosen.map(i => <td key={i.slug}>{show(i)}</td>)}</tr>
                    </tbody>
                  ))}
                  <tbody>
                    <tr>{chosen.map(i => (
                      <td key={i.slug} className="cmp-go">
                        <Link to={`/offerings/${i.slug}`} aria-label={`See details for ${i.name}`}>See details</Link>
                        {GUIDES[i.slug] && <Link to={`/guides/${GUIDES[i.slug]}`} aria-label={`Read the guide for ${i.name}`}>Read the guide</Link>}
                      </td>
                    ))}</tr>
                  </tbody>
                </table>
              </div>
            )}
            <p className="cmp-note">This is general information, not medical advice. If you are pregnant or breastfeeding, take medicine, have a health condition or allergies, or are choosing for someone under 18, please talk with a health professional before using any herb or sea moss.</p>
          </>
        )}
      </div>
    </>
  );
};

export default Compare;
