import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SEOHead from '../components/SEOHead';
import { useCart } from '../components/cart';
import { guessFormat, loadItems, type Item } from '../components/quiz/config';
import './seamoss.css';

/** Every sea moss in the shop, ready to buy by kind and size. New ones appear by themselves. */

const Card: React.FC<{ item: Item }> = ({ item }) => {
  const { addItem } = useCart();
  const open = (s: Item['sizes'][number]) => item.inStock && s.inStock;
  const [picked, setPicked] = useState(() => item.sizes.find(open)?.id ?? item.sizes[0]?.id);
  const size = item.sizes.find(s => s.id === picked);
  const ready = size ? open(size) : item.inStock;
  const add = () => addItem({
    productId: item.id, variantId: size?.id, title: item.title, variantTitle: size?.name,
    price: size ? size.price : item.price, image: item.image, quantity: 1,
    isSubscription: false, maxQuantity: (size ? size.left : item.left) || 99, category: item.category,
  });
  return (
    <article className={`sm-card${item.inStock ? '' : ' sm-out'}`}>
      <Link to={`/offerings/${item.slug}`} className="sm-pic" tabIndex={-1} aria-hidden="true">{item.image && <img src={item.image} alt="" loading="lazy" />}</Link>
      <div className="sm-words">
        <h2><Link to={`/offerings/${item.slug}`}>{item.name}</Link></h2>
        {!item.sizes.length && item.ingredients && <p>{item.ingredients}</p>}
        {item.sizes.length > 0 && (
          <div className="sm-sizes" role="group" aria-label={`Size of ${item.name}`}>
            {item.sizes.map(s => (
              <button key={s.id} type="button" aria-pressed={s.id === picked} disabled={!open(s)} onClick={() => setPicked(s.id)}
                aria-label={open(s) ? s.name : `${s.name}, sold out`}>{s.name}</button>
            ))}
          </div>
        )}
        <p className="sm-price">${(size ? size.price : item.price).toFixed(2)}</p>
      </div>
      <button type="button" className="sm-add" disabled={!ready} onClick={add}
        aria-label={ready ? `Add ${item.name}${size ? `, ${size.name},` : ''} to cart` : `${item.name} is sold out`}>{ready ? 'Add to Cart' : 'Sold Out'}</button>
    </article>
  );
};

const SeaMoss: React.FC = () => {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // What can be bought comes first, and single kinds come before the bundle.
    loadItems().then(all => setItems(all.filter(i => !i.digital && guessFormat(i) === 'seamoss')
      .sort((a, b) => Number(b.inStock) - Number(a.inStock) || Number(b.sizes.length > 0) - Number(a.sizes.length > 0) || a.order - b.order)))
      .catch(() => setFailed(true));
  }, []);
  const warnings = [...new Set<string>((items || []).map(i => i.warnings).filter(Boolean))];

  return (
    <>
      <SEOHead title="St. Lucian Sea Moss" description="Golden, purple and green sea moss from St. Lucia, sold by size or as a trio." url="/sea-moss" />
      <div className="min-h-screen pt-32 pb-24 sm">
        <header>
          <h1 data-living>Sea Moss</h1>
          <p>Golden, purple and green sea moss from St. Lucia. Pick a kind, then a size.</p>
        </header>
        {failed && <p role="alert">The sea moss did not load. Please refresh the page, or <Link to="/offerings">see all offerings</Link>.</p>}
        {!failed && !items && <p role="status">Loading the sea moss…</p>}
        {items && !items.length && <p>There is no sea moss in the shop right now. <Link to="/offerings">See all offerings</Link>.</p>}
        <div className="sm-grid">{items?.map(i => <Card key={i.id} item={i} />)}</div>
        {items && items.length > 0 && (
          <div className="sm-after">
            <section>
              <h3>How do I use it?</h3>
              <p>Our guide shows how to soak it, blend it into a gel and store it.</p>
              <Link to="/guides/sea-moss">Read the Sea Moss Guide</Link>
            </section>
            {warnings.length > 0 && <section className="sm-warn"><h3>Before you buy</h3>{warnings.map(w => <p key={w}>{w.replace(/^Specific:\s*/, '')}</p>)}</section>}
          </div>
        )}
      </div>
    </>
  );
};

export default SeaMoss;
