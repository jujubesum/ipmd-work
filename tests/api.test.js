const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

const TEST_PRODUCTS = [
  { name: 'Wireless Headphones', description: 'Bluetooth headphones with noise cancelling', category: 'electronics', price: 129.99 },
  { name: 'Mechanical Keyboard', description: 'Hot-swappable mechanical keyboard', category: 'electronics', price: 89.5 },
  { name: 'Ceramic Mug', description: 'Handmade ceramic mug', category: 'home', price: 15.0 },
  { name: 'Yoga Mat', description: 'Non-slip yoga mat', category: 'fitness', price: 24.99 },
  { name: 'Atomic Habits', description: 'Building good habits, one step at a time', category: 'books', price: 16.99 },
];

let db, app;
before(async () => {
  db = createDb(':memory:');
  await db.init();
  await db.insertMany(TEST_PRODUCTS);
  app = createApp(db);
});
after(async () => { await db.close(); });

test('GET /health returns ok and db connected', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', database: 'connected' });
});

test('GET /products returns items and total', async () => {
  const res = await request(app).get('/products');
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 5);
  assert.equal(res.body.limit, 20);
  assert.equal(res.body.offset, 0);
  assert.equal(res.body.items.length, 5);
  assert.ok('id' in res.body.items[0] && 'price' in res.body.items[0]);
});

test('GET /products filters by category', async () => {
  const res = await request(app).get('/products?category=electronics');
  assert.equal(res.body.total, 2);
  assert.ok(res.body.items.every((i) => i.category === 'electronics'));
});

test('GET /products filters by price range', async () => {
  const res = await request(app).get('/products?min_price=20&max_price=100');
  assert.equal(res.body.total, 2);
  assert.ok(res.body.items.every((i) => i.price >= 20 && i.price <= 100));
});

test('GET /products text search matches name and description', async () => {
  const res = await request(app).get('/products?search=wireless');
  assert.equal(res.body.total, 1);
  assert.equal(res.body.items[0].name, 'Wireless Headphones');
  const res2 = await request(app).get('/products?search=habits');
  assert.equal(res2.body.total, 1);
});

test('GET /products pagination with limit/offset', async () => {
  const p1 = (await request(app).get('/products?limit=2&offset=0')).body;
  const p2 = (await request(app).get('/products?limit=2&offset=2')).body;
  assert.equal(p1.total, 5);
  assert.equal(p1.items.length, 2);
  assert.equal(p2.items.length, 2);
  const ids1 = new Set(p1.items.map((i) => i.id));
  assert.ok(p2.items.every((i) => !ids1.has(i.id)));
});

test('invalid price range returns 422', async () => {
  const res = await request(app).get('/products?min_price=100&max_price=10');
  assert.equal(res.status, 422);
  assert.match(res.body.detail, /min_price/);
});

test('invalid limit returns 422', async () => {
  assert.equal((await request(app).get('/products?limit=0')).status, 422);
  assert.equal((await request(app).get('/products?limit=not-a-number')).status, 422);
});

test('page beyond last returns empty items with correct total', async () => {
  const res = await request(app).get('/products?limit=10&offset=100');
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 5);
  assert.deepEqual(res.body.items, []);
});