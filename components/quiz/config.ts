import { supabase } from '../../lib/supabase';

/*
 * What the quiz says and what it may suggest. Saved by an admin in site_settings under
 * "path_quiz"; the defaults below are used until then. That table is publicly readable,
 * so nothing private belongs in it. Visitors' answers are never written anywhere.
 */

export type Step = { key: string; title: string; hint?: string; options: [string, string][] };
export type Path = { name: string; why: string };
export type Format = 'tea' | 'extract' | 'seamoss' | 'journal';
/** One product's sign-off. `label` is the ingredient and warning text that was reviewed. */
export type Approval = { on: boolean; format: Format; intents: string[]; why: string; care: string; label?: string };
export type QuizConfig = { version: number; steps: Step[]; paths: Record<string, Path>; products: Record<string, Approval>; blogs: Record<string, BlogPick> };
export type Blog = { slug: string; title: string; image: string; excerpt: string };
/** Who a blog is suggested to. `everyone` also shows it to people the safety question holds products back from. */
export type BlogPick = { intents: string[]; everyone: boolean };
export type Item = {
  id: string; left: number; slug: string; name: string; title: string; image: string; price: number; from: boolean; inStock: boolean; digital: boolean;
  ingredients: string; warnings: string; use: string; category: string; order: number;
  sizes: { id: string; left: number; name: string; price: number; inStock: boolean }[];
};
export type Answers = Record<string, string>;

export const SETTINGS_KEY = 'path_quiz';
export const FORMATS: Record<Format, { one: string; many: string; about: string }> = {
  tea: { one: 'Loose leaf tea', many: 'teas', about: 'Dried herbs that you steep in hot water.' },
  extract: { one: 'Liquid extract', many: 'extracts', about: 'Herbs soaked in alcohol or glycerin, then strained.' },
  seamoss: { one: 'Sea moss', many: 'sea moss', about: 'A sea vegetable, often soaked and blended into a gel.' },
  journal: { one: 'Digital planner', many: 'journals', about: 'Pages you download, then fill in or print.' },
};

const STEPS: Step[] = [
  { key: 'intent', title: 'What brings you here?', options: [
    ['cycle', 'My cycle'], ['rest', 'Rest and ritual'], ['nourish', 'Daily nourishment'],
    ['spirit', 'Spiritual study'], ['herbs', 'Learning herbs']] },
  { key: 'level', title: 'New to herbs?', options: [
    ['new', 'Just beginning'], ['some', 'I use them sometimes'], ['deep', 'They are part of my life']] },
  { key: 'format', title: 'What calls to you?', options: [
    ['tea', 'Teas'], ['extract', 'Extracts'], ['seamoss', 'Sea moss'],
    ['journal', 'Journals and guides'], ['open', 'Surprise me']] },
  { key: 'first', title: 'Where to first?', options: [
    ['learn', 'Learn something'], ['shop', 'Look at offerings'], ['community', 'Join the community']] },
  { key: 'safety', title: 'Quick safety check',
    hint: 'Are you pregnant or breastfeeding, taking medicine, under 18, or living with allergies or a health condition?',
    options: [['no', 'No, none of these'], ['yes', 'Yes or not sure'], ['skip', 'I’d rather not say']] },
];

export const DEFAULTS: QuizConfig = {
  version: 0,
  steps: STEPS,
  paths: {
    cycle: { name: 'The Cycle Keeper', why: 'You want to understand your rhythm.' },
    rest: { name: 'The Moon Rester', why: 'You are making room for rest and ritual.' },
    nourish: { name: 'The Earth Tender', why: 'You want care you can return to each day.' },
    spirit: { name: 'The Star Student', why: 'You are here to study and reflect.' },
    herbs: { name: 'The Plant Listener', why: 'You want to know the plants themselves.' },
    skip: { name: 'The Open Seeker', why: 'You left the door open, so look around freely.' },
  },
  // Nothing that is eaten or drunk is suggested until an admin reviews it.
  products: {
    womb_wellness_journal: {
      on: true, format: 'journal', intents: ['cycle'],
      why: 'It gives you one place to write down and follow your own rhythm.',
      care: 'It includes general information about herbs. It is education, not medical advice.',
    },
  },
  blogs: {},
};

/** The project brief keeps chaparral out of suggestions until a qualified safety review. */
export const locked = (slug: string) => /chaparral|creosote/i.test(slug);

const text = (html: string | null | undefined) => {
  const s = new DOMParser().parseFromString((html || '').replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, ' $&'), 'text/html').body.textContent!.replace(/\s+/g, ' ').trim();
  return /^Enter (ingredients|warnings|usage)/i.test(s) ? '' : s;
};
export const labelOf = (i: Item) => `${i.ingredients}|${i.warnings}`;
export const guessFormat = (i: Item): Format => i.digital ? 'journal' : /sea moss/i.test(i.category + i.name) ? 'seamoss' : /\btea\b/i.test(i.title) ? 'tea' : 'extract';

/** Saved wording is laid over the defaults, so a missing or odd value can never break the quiz. */
export function merge(saved: any): QuizConfig {
  const str = (v: any, d: string) => typeof v === 'string' && v.trim() ? v : d;
  return {
    version: Number(saved?.version) || 0,
    steps: STEPS.map(s => {
      const o = saved?.steps?.find?.((x: any) => x?.key === s.key);
      if (!o || s.key === 'safety') return s; // the safety question is fixed
      return { ...s, title: str(o.title, s.title), options: s.options.map(([v, l]) => [v, str(o.options?.find?.((x: any) => x?.[0] === v)?.[1], l)] as [string, string]) };
    }),
    paths: Object.fromEntries(Object.entries(DEFAULTS.paths).map(([k, p]) => [k, { name: str(saved?.paths?.[k]?.name, p.name), why: str(saved?.paths?.[k]?.why, p.why) }])),
    products: saved?.products && typeof saved.products === 'object' ? saved.products : DEFAULTS.products,
    blogs: Object.fromEntries(Object.entries<any>(saved?.blogs && typeof saved.blogs === 'object' ? saved.blogs : {})
      .map(([slug, b]) => [slug, { intents: Array.isArray(b?.intents) ? b.intents : [], everyone: b?.everyone === true }])),
  };
}

export async function loadConfig(): Promise<QuizConfig> {
  const { data, error } = await supabase.from('site_settings').select('value').eq('key', SETTINGS_KEY).maybeSingle();
  if (error) throw error;
  return merge(data?.value);
}

/** Every public product is fetched at once, so the request says nothing about anyone's answers. */
export async function loadItems(): Promise<Item[]> {
  const [p, v] = await Promise.all([
    supabase.from('products').select('id,slug,title,category,price,featured_image_url,ingredients,warnings,usage_instructions,is_digital,is_sold_out,has_variants,track_inventory,allow_backorders,inventory_quantity,sort_order').eq('status', 'active').eq('published', true),
    supabase.from('product_variants').select('id,product_id,option1,option2,price,inventory_quantity').order('sort_order'),
  ]);
  if (p.error || v.error) throw p.error || v.error;
  return (p.data as any[]).map(x => {
    const sizes = x.has_variants ? (v.data as any[]).filter(s => s.product_id === x.id) : [];
    const left = sizes.filter(s => s.inventory_quantity > 0);
    const prices = (left.length ? left : sizes).map(s => Number(s.price));
    return {
      id: x.id, left: x.inventory_quantity ?? 0, slug: x.slug, title: x.title, name: x.title.split(/\s[|–-]\s|\s-(?=\S)/)[0].trim(), image: x.featured_image_url || '', category: x.category || '',
      price: prices.length ? Math.min(...prices) : Number(x.price), from: new Set(prices).size > 1, digital: !!x.is_digital,
      inStock: !x.is_sold_out && (sizes.length ? left.length > 0 : !x.track_inventory || x.allow_backorders || x.inventory_quantity > 0),
      ingredients: text(x.ingredients), warnings: text(x.warnings), use: text(x.usage_instructions), order: x.sort_order ?? 999,
      sizes: sizes.map(s => ({ id: s.id, left: s.inventory_quantity, name: [s.option1, s.option2].filter(Boolean).join(', '), price: Number(s.price) || Number(x.price), inStock: s.inventory_quantity > 0 })),
    };
  }).sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/** Every published blog, newest first. Like the products, they are all fetched at once. */
export async function loadBlogs(): Promise<Blog[]> {
  const { data, error } = await supabase.from('blog_posts').select('slug,title,excerpt,cover_image_url').eq('published', true).order('created_at', { ascending: false });
  if (error) throw error;
  return (data as any[]).map(b => ({ slug: b.slug, title: b.title, image: b.cover_image_url || '', excerpt: text(b.excerpt) }));
}

/** Why a product can't be suggested, in words an admin can act on. Empty means it is ready. */
export function problem(i: Item, a: Approval | undefined): string {
  if (locked(i.slug)) return 'Kept out of the quiz until a qualified safety review, as your project brief asks.';
  if (!a?.on) return 'Not in the quiz.';
  if (!a.intents.length) return 'Choose at least one interest.';
  if (!a.why.trim()) return 'Write why it is a match.';
  if (!i.digital && !a.care.trim()) return 'Write the safety note.';
  if (!i.digital && a.label !== labelOf(i)) return 'The ingredients or warnings changed since you approved it. Check them again.';
  if (!i.inStock) return 'Sold out, so it is hidden until it is back.';
  return '';
}

export type Match = { item: Item; approval: Approval };

/** Plain rules, same answers in, same results out. Safety, approval and stock come before everything. */
export function match(a: Answers, c: QuizConfig, items: Item[]): { picks: Match[]; offFormat: boolean } {
  if (a.safety !== 'no') return { picks: [], offFormat: false };
  const ok = items.filter(i => !problem(i, c.products[i.slug]))
    .map(item => ({ item, approval: c.products[item.slug] }))
    .filter(m => a.intent === 'skip' || m.approval.intents.includes(a.intent));
  const chosen = a.format in FORMATS, same = ok.filter(m => m.approval.format === a.format);
  return { picks: (same.length ? same : ok).slice(0, 3), offFormat: chosen && !same.length && ok.length > 0 };
}

export const MOST_BLOGS = 3;
/** These answers to the first question go straight to the blogs, and show every one that is ticked. No products are shown, because the safety question was not asked. */
export const STRAIGHT_TO_BLOGS = ['spirit', 'herbs'];
/** Blogs an admin chose for this interest. Articles about herbs stay hidden unless the safety answer is "no". */
export function matchBlogs(a: Answers, c: QuizConfig, blogs: Blog[]): Blog[] {
  return blogs.filter(b => {
    const p = c.blogs[b.slug];
    return !!p?.intents.length && (a.safety === 'no' || p.everyone) && (a.intent === 'skip' || p.intents.includes(a.intent));
  }).slice(0, STRAIGHT_TO_BLOGS.includes(a.intent) ? undefined : MOST_BLOGS);
}
