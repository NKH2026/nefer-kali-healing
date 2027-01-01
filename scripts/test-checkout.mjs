// Checks what the checkout charges and refuses. Run: npm run test:checkout
import test from 'node:test';
import assert from 'node:assert/strict';
import { priceItems } from '../supabase/functions/create-checkout/price.ts';

const base = { price: 20, status: 'active', published: true, is_sold_out: false, is_digital: false, is_preorder: false, has_variants: false, track_inventory: true, allow_backorders: false, inventory_quantity: 2, subscription_available: false, subscription_discount_percent: 10 };
const products = [
  { ...base, id: 'plain', title: 'Plain' },
  { ...base, id: 'sized', title: 'Sized', has_variants: true, subscription_available: true },
  { ...base, id: 'pdf', title: 'Planner', price: '17.77', is_digital: true, inventory_quantity: 0 },
  { ...base, id: 'gone', title: 'Gone', is_sold_out: true },
  { ...base, id: 'draft', title: 'Draft', status: 'draft' },
  { ...base, id: 'pre', title: 'Preorder', is_preorder: true, inventory_quantity: 0 },
];
const variants = [
  { id: 's1', product_id: 'sized', option1: '1oz', option2: 'Spirits', price: 17, inventory_quantity: 3 },
  { id: 's2', product_id: 'sized', option1: '2oz', option2: null, price: 25, inventory_quantity: 0 },
];
// Stands in for the database: same filters, no network.
const db = { from: (t) => {
  let rows = t === 'products' ? products : variants;
  const q = { select: () => q, in: (c, v) => (rows = rows.filter(r => v.includes(r[c])), q), eq: (c, v) => (rows = rows.filter(r => r[c] === v), q), then: (ok) => ok({ data: rows, error: null }) };
  return q;
} };
const run = (...items) => priceItems(db, items);
const refuses = async (pattern, ...items) => assert.match((await run(...items)).error ?? 'accepted', pattern);

test('charges the price in the database, whatever the browser says', async () => {
  assert.equal((await run({ productId: 'plain', quantity: 1, price: 0.01 })).items[0].price, 20);
  assert.equal((await run({ productId: 'sized', variantId: 's1', quantity: 2 })).items[0].price, 17);
  assert.equal(Math.round((await run({ productId: 'sized', variantId: 's1', quantity: 1, isSubscription: true })).items[0].price * 100), 1530);
});
test('never sells more than there are', async () => {
  await refuses(/Only 2 of Plain are left\./, { productId: 'plain', quantity: 3 });
  await refuses(/sold out in that size/, { productId: 'sized', variantId: 's2', quantity: 1 });
  await refuses(/sold out/, { productId: 'gone', quantity: 1 });
  await refuses(/Only 3/, { productId: 'sized', variantId: 's1', quantity: 2 }, { productId: 'sized', variantId: 's1', quantity: 2, isSubscription: true });
});
test('downloads and preorders do not run out', async () => assert.equal((await run({ productId: 'pdf', quantity: 1 }, { productId: 'pre', quantity: 1 })).items.length, 2));
test('asks for a size', async () => { await refuses(/choose a size/, { productId: 'sized', quantity: 1 }); await refuses(/size/, { productId: 'sized', variantId: 'x', quantity: 1 }); });
test('refuses odd quantities and hidden products', async () => {
  for (const quantity of [0, -1, 1.5, 100, '2']) await refuses(/quantity/, { productId: 'plain', quantity });
  await refuses(/no longer available/, { productId: 'draft', quantity: 1 });
});
