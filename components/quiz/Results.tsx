import React, { useState } from 'react';
import { subscribeToNewsletter } from '../../lib/kit';
import { FORMATS, type Answers, type Blog, type Match, type Path } from './config';

const money = (m: Match) => m.item.price ? `${m.item.from ? 'from ' : ''}$${m.item.price.toFixed(2)}` : 'Contact us for the price';

export function Picks({ picks, answers, offFormat, onOpen }: { picks: Match[]; answers: Answers; offFormat: boolean; onOpen: (slug: string) => void }) {
  if (!picks.length) return null;
  return (
    <section className="pq-picks" aria-label="Suggestions for you">
      {offFormat && <p className="pq-hint">Nothing in {FORMATS[answers.format as keyof typeof FORMATS].many} fits right now, but {picks.length > 1 ? 'these match' : 'this matches'} what brought you here.</p>}
      {picks.map((m, i) => {
        const f = FORMATS[m.approval.format], { item } = m;
        return (
          <article className={`pq-card${i ? '' : ' pq-first'}`} key={item.slug}>
            {item.image && <img src={item.image} alt="" loading="lazy" />}
            <div>
              <h3>{item.name}</h3>
              <p className="pq-meta">{f.one}, {money(m)}</p>
              <p>{m.approval.why}</p>
              {answers.level === 'new' && <p className="pq-soft">{f.about}</p>}
            </div>
            <div className="pq-more">
              {m.approval.care && <p className="pq-care">{m.approval.care}</p>}
              {(item.ingredients || item.warnings) && (
                <details open={answers.level === 'deep'}>
                  <summary>Ingredients and warnings</summary>
                  {item.ingredients && <p>{item.ingredients}</p>}
                  {item.warnings && <p>{item.warnings}</p>}
                </details>
              )}
              <button className="pq-see" aria-label={`See details for ${item.name}`} onClick={() => onOpen(item.slug)}>See details</button>
            </div>
          </article>
        );
      })}
    </section>
  );
}

export function Reads({ blogs, onOpen }: { blogs: Blog[]; onOpen: (slug: string) => void }) {
  if (!blogs.length) return null;
  return (
    <section className="pq-picks" aria-label="Articles for you">
      {blogs.map(b => (
        <article className="pq-card" key={b.slug}>
          {b.image && <img src={b.image} alt="" loading="lazy" />}
          <div className={b.image ? undefined : 'pq-wide'}>
            <h3>{b.title}</h3>
            {b.excerpt && <p className="pq-clip">{b.excerpt}</p>}
          </div>
          <div className="pq-more"><button className="pq-see" aria-label={`Read ${b.title}`} onClick={() => onOpen(b.slug)}>Read the article</button></div>
        </article>
      ))}
    </section>
  );
}

/** Sends from the visitor's own phone or email app, so the site never receives their result. */
export function Keep({ path, picks, blogs, links }: { path: Path; picks: Match[]; blogs: Blog[]; links: { label: string; to: string }[] }) {
  const [note, setNote] = useState(''), [email, setEmail] = useState(''), [join, setJoin] = useState<'closed' | 'open' | 'busy' | 'done'>('closed');
  const site = 'https://www.neferkalihealing.org';
  const text = [`My path: ${path.name}`, path.why, '', ...picks.map(m => `${m.item.name}: ${site}/offerings/${m.item.slug}`), ...blogs.map(b => `${b.title}: ${site}/wisdom/${b.slug}`), ...links.map(l => `${l.label}: ${site}${l.to}`)].join('\n');
  const send = async () => {
    setNote('');
    try {
      if (navigator.share) await navigator.share({ title: 'My path at Nefer Kali Healing', text });
      else window.location.href = `mailto:?subject=${encodeURIComponent('My path at Nefer Kali Healing')}&body=${encodeURIComponent(text)}`;
    } catch (e: any) {
      if (e?.name === 'AbortError') return; // they changed their mind
      try { await navigator.clipboard.writeText(text); setNote('Copied. You can paste it into an email or a note.'); }
      catch { setNote('Your phone did not allow that. A screenshot of this page works too.'); }
    }
  };
  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault(); if (join === 'busy') return;
    setJoin('busy'); setNote('');
    const r = await subscribeToNewsletter({ email });
    setNote(r.message); setJoin(r.success ? 'done' : 'open'); if (r.success) setEmail('');
  };
  return (
    <div className="pq-keep">
      <div className="pq-row">
        <button className="pq-small" onClick={send}>Email this to myself</button>
        {join === 'closed' && <button className="pq-small" onClick={() => setJoin('open')}>Join the newsletter</button>}
      </div>
      {(join === 'open' || join === 'busy') && (
        <form onSubmit={subscribe}>
          <label>Your email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} disabled={join === 'busy'} /></label>
          <p className="pq-soft">This signs you up for our monthly newsletter. Your quiz answers are not included.</p>
          <button className="pq-see" disabled={join === 'busy'}>{join === 'busy' ? 'Signing you up…' : 'Sign me up'}</button>
        </form>
      )}
      <p role="status" className="pq-soft">{note}</p>
    </div>
  );
}
