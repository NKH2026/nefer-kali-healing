import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, Save } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { DEFAULTS, FORMATS, MOST_BLOGS, SETTINGS_KEY, STRAIGHT_TO_BLOGS, guessFormat, labelOf, loadBlogs, loadConfig, loadItems, locked, match, matchBlogs, problem, type Answers, type Approval, type Blog, type BlogPick, type Format, type Item, type QuizConfig } from '../../components/quiz/config';

const box = 'bg-white/5 border border-white/10 rounded-xl p-5 space-y-4';
const input = 'w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white font-urbanist placeholder:text-gray-500 focus:border-purple-500/50 focus:outline-none';
const small = 'text-sm text-gray-400 font-urbanist';
const TABS = [['products', 'Products'], ['blogs', 'Blogs'], ['test', 'Try it'], ['words', 'Words']] as const;
const INTERESTS = DEFAULTS.steps[0].options.map(([v]) => v);

const PathQuizAdmin = () => {
  const [config, setConfig] = useState<QuizConfig | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [tab, setTab] = useState<typeof TABS[number][0]>('products');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [test, setTest] = useState<Answers>({ intent: 'cycle', format: 'open', safety: 'no' });

  useEffect(() => {
    Promise.all([loadConfig(), loadItems(), loadBlogs()]).then(([c, i, b]) => { setConfig(c); setItems(i); setBlogs(b); })
      .catch(() => setMessage({ ok: false, text: 'The quiz settings did not load. Refresh the page to try again.' }));
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (!config) return <div className="text-white font-urbanist">{message?.text || 'Loading the quiz…'}</div>;

  const change = (c: Partial<QuizConfig>) => { setConfig({ ...config, ...c }); setDirty(true); setMessage(null); };
  const setProduct = (i: Item, a: Partial<Approval>) => {
    const old = config.products[i.slug] || { on: false, format: guessFormat(i), intents: [], why: '', care: '' };
    change({ products: { ...config.products, [i.slug]: { ...old, ...a } } });
  };
  const setBlog = (slug: string, b: Partial<BlogPick>) => change({ blogs: { ...config.blogs, [slug]: { intents: [], everyone: false, ...config.blogs[slug], ...b } } });
  const setStep = (key: string, title: string | null, option?: [string, string]) => change({
    steps: config.steps.map(s => s.key !== key ? s : { ...s, title: title ?? s.title, options: option ? s.options.map(o => o[0] === option[0] ? option : o) : s.options }) });
  const interest = (v: string) => config.steps[0].options.find(o => o[0] === v)![1];

  const save = async () => {
    const unfinished = items.find(i => config.products[i.slug]?.on && !locked(i.slug) && /^(Choose|Write)/.test(problem(i, config.products[i.slug])));
    if (unfinished) { setTab('products'); setMessage({ ok: false, text: `${unfinished.name}: ${problem(unfinished, config.products[unfinished.slug])}` }); return; }
    setSaving(true);
    try {
      // Two people editing at once: never write over a newer save without saying so.
      const live = await loadConfig();
      if (live.version !== config.version) { setMessage({ ok: false, text: 'Someone saved changes after you opened this page. Refresh to see them, then make yours again.' }); return; }
      const value = { ...config, version: config.version + 1 };
      const { error } = await supabase.from('site_settings').upsert({ key: SETTINGS_KEY, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) throw error;
      setConfig(value); setDirty(false); setMessage({ ok: true, text: 'Saved. The quiz on your website uses this now.' });
    } catch { setMessage({ ok: false, text: 'That did not save. Check your connection and that you are still signed in, then try again.' }); }
    finally { setSaving(false); }
  };

  const tried = match(test, config, items), triedBlogs = matchBlogs(test, config, blogs);
  const crowded = INTERESTS.filter(v => !STRAIGHT_TO_BLOGS.includes(v) && blogs.filter(b => config.blogs[b.slug]?.intents.includes(v)).length > MOST_BLOGS);
  const pick = (key: string, label: string, options: [string, string][]) => (
    <label className={`block space-y-2 ${small}`}>{label}
      <select className={input} value={test[key]} onChange={e => setTest({ ...test, [key]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v} className="bg-black">{l}</option>)}</select>
    </label>
  );

  return (
    <div className="space-y-8 pb-28 max-w-3xl">
      <div>
        <h2 className="text-3xl font-cinzel text-white mb-2">Path quiz</h2>
        <p className="text-gray-400 font-urbanist">Choose the products and blogs the “Find my path” quiz may suggest, and change its words. Nothing that is eaten or drunk is suggested until you approve it here.</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Parts of the quiz">
        {TABS.map(([v, l]) => (
          <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}
            className={`min-h-[48px] px-5 rounded-lg border font-urbanist text-base ${tab === v ? 'bg-purple-600 border-purple-400 text-white' : 'bg-white/5 border-white/10 text-gray-300 hover:text-white'}`}>{l}</button>
        ))}
      </div>

      {tab === 'products' && <section className="space-y-4">
        <h3 className="text-xl font-cinzel text-white">Products the quiz may suggest</h3>
        {items.map(i => {
          const a = config.products[i.slug], on = !!a?.on && !locked(i.slug), why = problem(i, a);
          return (
            <div key={i.slug} className={box}>
              <label className="flex items-center gap-4 cursor-pointer">
                <input type="checkbox" className="w-6 h-6 accent-purple-500 flex-shrink-0" checked={on} disabled={locked(i.slug)}
                  onChange={e => setProduct(i, { on: e.target.checked, label: labelOf(i) })} />
                <span><span className="block text-white font-urbanist text-lg">{i.name}</span>
                  <span className={why && (on || locked(i.slug)) ? 'text-sm text-amber-300 font-urbanist' : small}>{on && !why ? 'The quiz can suggest this.' : why}</span></span>
              </label>
              {!locked(i.slug) && (
                <details className={small}><summary className="cursor-pointer py-2">Ingredients and warnings on your product page</summary>
                  <p className="py-1">{i.ingredients || 'No ingredients are listed.'}</p><p className="py-1">{i.warnings || 'No warnings are listed.'}</p></details>
              )}
              {on && (
                <div className="space-y-4">
                  {why.startsWith('The ingredients') && <button className="px-4 py-3 rounded-lg border border-amber-300/50 text-amber-200 font-urbanist" onClick={() => setProduct(i, { label: labelOf(i) })}>I checked them, approve again</button>}
                  <fieldset className="space-y-2"><legend className={small}>Suggest it to people who choose</legend>
                    <div className="flex flex-wrap gap-2">{INTERESTS.map(v => (
                      <label key={v} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white font-urbanist cursor-pointer">
                        <input type="checkbox" className="w-5 h-5 accent-purple-500" checked={a.intents.includes(v)} onChange={e => setProduct(i, { intents: e.target.checked ? [...a.intents, v] : a.intents.filter(x => x !== v) })} />{interest(v)}
                      </label>))}</div>
                  </fieldset>
                  <label className={`block space-y-2 ${small}`}>Kind
                    <select className={input} value={a.format} onChange={e => setProduct(i, { format: e.target.value as Format })}>{Object.entries(FORMATS).map(([v, f]) => <option key={v} value={v} className="bg-black">{f.one}</option>)}</select></label>
                  <label className={`block space-y-2 ${small}`}>Why it is a match (visitors read this)
                    <textarea className={input} rows={2} maxLength={180} value={a.why} placeholder="Say what it is for in daily life. Avoid naming an illness or promising a result." onChange={e => setProduct(i, { why: e.target.value })} /></label>
                  <label className={`block space-y-2 ${small}`}>Safety note (visitors read this)
                    <textarea className={input} rows={2} maxLength={260} value={a.care} placeholder="Who should not use it, or should ask a professional first?" onChange={e => setProduct(i, { care: e.target.value })} /></label>
                </div>
              )}
            </div>
          );
        })}
      </section>}

      {tab === 'blogs' && <section className="space-y-4">
        <h3 className="text-xl font-cinzel text-white">Blogs the quiz may suggest</h3>
        <p className={small}>Tick who should see each blog. New blogs appear here once they are published. People who choose {STRAIGHT_TO_BLOGS.map(interest).join(' or ')} go straight to every blog you tick for it, with a reminder to ask a health professional before taking any herbs. Other answers show up to {MOST_BLOGS}, newest first.</p>
        {crowded.length > 0 && <p className="text-sm text-amber-300 font-urbanist">More than {MOST_BLOGS} blogs are ticked for {crowded.map(interest).join(', ')}, so only the newest {MOST_BLOGS} will show.</p>}
        {!blogs.length && <p className={small}>You have no published blogs yet.</p>}
        {blogs.map(b => {
          const p = config.blogs[b.slug] || { intents: [], everyone: false };
          return (
            <div key={b.slug} className={box}>
              <fieldset className="space-y-3"><legend className="text-white font-urbanist text-lg">{b.title}</legend>
                <p className={small}>Suggest it to people who choose</p>
                <div className="flex flex-wrap gap-2">{INTERESTS.map(v => (
                  <label key={v} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-white font-urbanist cursor-pointer">
                    <input type="checkbox" className="w-5 h-5 accent-purple-500" checked={p.intents.includes(v)} onChange={e => setBlog(b.slug, { intents: e.target.checked ? [...p.intents, v] : p.intents.filter(x => x !== v) })} />{interest(v)}
                  </label>))}</div>
                {p.intents.length > 0 && (
                  <label className={`flex items-start gap-3 cursor-pointer ${small}`}>
                    <input type="checkbox" className="w-5 h-5 mt-0.5 accent-purple-500 flex-shrink-0" checked={p.everyone} onChange={e => setBlog(b.slug, { everyone: e.target.checked })} />
                    <span>It does not talk about taking herbs or remedies, so also show it to people who say they are pregnant, take medicine or have a health condition.</span>
                  </label>
                )}
              </fieldset>
            </div>
          );
        })}
      </section>}

      {tab === 'test' && <section className={box}>
        <h3 className="text-xl font-cinzel text-white">Try it before you save</h3>
        <div className="grid sm:grid-cols-3 gap-4">
          {pick('intent', config.steps[0].title, [...config.steps[0].options, ['skip', 'Skipped']])}
          {pick('format', config.steps[2].title, [...config.steps[2].options, ['skip', 'Skipped']])}
          {pick('safety', config.steps[4].title, config.steps[4].options)}
        </div>
        <p className="text-white font-urbanist">{tried.picks.length ? `The quiz would suggest: ${tried.picks.map(m => m.item.name).join(', ')}.` : 'The quiz would suggest no products.'}</p>
        <p className="text-white font-urbanist">{triedBlogs.length ? `The quiz would suggest these blogs: ${triedBlogs.map(b => b.title).join('; ')}.` : 'The quiz would suggest no blogs, only the general links.'}</p>
      </section>}

      {tab === 'words' && <section className="space-y-4">
        <h3 className="text-xl font-cinzel text-white">The words</h3>
        {config.steps.map((s, n) => s.key === 'safety' ? (
          <div key={s.key} className={box}><p className="text-white font-urbanist">{s.title}</p><p className={small}>{s.hint}</p><p className={small}>This question stays fixed because it decides whether products can be shown at all.</p></div>
        ) : (
          <div key={s.key} className={box}>
            <label className={`block space-y-2 ${small}`}>Question {n + 1}<input className={input} maxLength={28} value={s.title} onChange={e => setStep(s.key, e.target.value)} /></label>
            <div className="grid sm:grid-cols-2 gap-3">{s.options.map(([v, l], k) => <label key={v} className={`block space-y-2 ${small}`}>Answer {k + 1}<input className={input} maxLength={24} value={l} onChange={e => setStep(s.key, null, [v, e.target.value])} /></label>)}</div>
          </div>
        ))}
        {Object.keys(config.paths).map(k => { const p = config.paths[k]; return (
          <div key={k} className={box}>
            <p className={small}>Result for {k === 'skip' ? 'people who skip the first question' : `“${interest(k)}”`}</p>
            <input aria-label="Path name" className={input} maxLength={24} value={p.name} onChange={e => change({ paths: { ...config.paths, [k]: { ...p, name: e.target.value } } })} />
            <input aria-label="Path description" className={input} maxLength={90} value={p.why} onChange={e => change({ paths: { ...config.paths, [k]: { ...p, why: e.target.value } } })} />
          </div>
        ); })}
      </section>}

      <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-30 bg-black/90 border-t border-white/10 p-4 pr-24 flex flex-wrap items-center gap-4">
        <button onClick={save} disabled={saving || !dirty} className="flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-500 disabled:bg-purple-900 disabled:text-gray-400 rounded-lg text-white font-urbanist font-medium">
          <Save className="w-4 h-4" />{saving ? 'Saving…' : 'Save quiz'}</button>
        <p role="status" className={`flex items-center gap-2 font-urbanist text-sm ${message?.ok === false ? 'text-red-300' : 'text-gray-300'}`}>
          {message && (message.ok ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />)}
          {message?.text || (dirty ? 'You have changes that are not saved.' : config.version ? `Saved version ${config.version}.` : 'Using the starting version.')}</p>
      </div>
    </div>
  );
};

export default PathQuizAdmin;
