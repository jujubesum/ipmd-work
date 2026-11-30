require('dotenv').config();
const { createDb } = require('./db');

const SAMPLE_PRODUCTS = [
  ['Wireless Headphones', 'Bluetooth over-ear headphones with noise cancelling', 'electronics', 129.99],
  ['Mechanical Keyboard', 'Hot-swappable mechanical keyboard with RGB backlight', 'electronics', 89.5],
  ['USB-C Hub', '7-in-1 USB-C hub with HDMI and SD card reader', 'electronics', 39.99],
  ['4K Monitor', '27 inch 4K UHD monitor with HDR support', 'electronics', 349.0],
  ['Bluetooth Speaker', 'Portable waterproof bluetooth speaker', 'electronics', 59.99],
  ['Ceramic Mug Set', 'Set of 4 handmade ceramic mugs', 'home', 34.95],
  ['Desk Lamp', 'Adjustable LED desk lamp with warm light', 'home', 45.0],
  ['Cotton Throw Blanket', 'Soft woven cotton throw blanket', 'home', 49.99],
  ['Cast Iron Skillet', 'Pre-seasoned cast iron skillet, 10 inch', 'home', 29.99],
  ['Aromatherapy Diffuser', 'Ultrasonic diffuser with essential oils', 'home', 27.5],
  ['Yoga Mat', 'Non-slip yoga mat with carrying strap', 'fitness', 24.99],
  ['Dumbbell Set', 'Adjustable dumbbell set, 5-25 lb pair', 'fitness', 119.0],
  ['Resistance Bands', 'Set of 5 resistance bands with handles', 'fitness', 19.99],
  ['Running Shoes', 'Lightweight running shoes with cushioned sole', 'fitness', 99.95],
  ['Water Bottle', 'Insulated stainless steel water bottle, 32 oz', 'fitness', 22.95],
  ['The Pragmatic Programmer', 'Classic software engineering book, 20th anniversary edition', 'books', 54.99],
  ['Designing Data-Intensive Applications', 'Guide to distributed systems and data architecture', 'books', 44.99],
  ['Atomic Habits', 'Practical strategies for building good habits', 'books', 16.99],
  ['Sapiens', 'A brief history of humankind', 'books', 18.95],
  ['Wireless Mouse', 'Ergonomic wireless mouse with silent clicks', 'electronics', 29.99],
  ['Standing Desk Frame', 'Electric height-adjustable standing desk frame', 'home', 299.0],
  ['Trail Backpack', '25L water-resistant trail backpack', 'fitness', 79.99],
  ['Notebook Trio', 'Three dotted notebooks for journaling and notes', 'books', 12.99],
  ['Smart Watch Band', 'Silicone sport band for smart watches', 'electronics', 14.99],
].map(([name, description, category, price]) => ({ name, description, category, price }));

async function seed(db) {
  await db.init();
  const existing = await db.count({});
  if (existing) {
    console.log(`Database already has ${existing} products; skipping seed.`);
    return existing;
  }
  await db.insertMany(SAMPLE_PRODUCTS);
  const count = await db.count({});
  console.log(`Seeded ${count} products.`);
  return count;
}

if (require.main === module) {
  const db = createDb();
  seed(db).then(() => db.close()).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { seed, SAMPLE_PRODUCTS };