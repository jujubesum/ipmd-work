const express = require('express');
const { createDb } = require('./db');

function parseIntParam(raw, name, defaultValue, min, max) {
  if (raw === undefined) return { value: defaultValue };
  if (!/^-?\d+$/.test(String(raw))) return { error: `${name} must be an integer` };
  const v = Number(raw);
  if (v < min || (max !== undefined && v > max)) {
    return { error: max !== undefined ? `${name} must be between ${min} and ${max}` : `${name} must be >= ${min}` };
  }
  return { value: v };
}

function parsePriceParam(raw, name) {
  if (raw === undefined) return { value: undefined };
  const v = Number(raw);
  if (Number.isNaN(v) || v < 0) return { error: `${name} must be a number >= 0` };
  return { value: v };
}

function createApp(db) {
  const app = express();
  app.use(express.json());

  app.get('/health', async (req, res) => {
    try {
      await db.healthCheck();
      res.json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  app.get('/products', async (req, res) => {
    const limitP = parseIntParam(req.query.limit, 'limit', 20, 1, 100);
    if (limitP.error) return res.status(422).json({ detail: limitP.error });
    const offsetP = parseIntParam(req.query.offset, 'offset', 0, 0);
    if (offsetP.error) return res.status(422).json({ detail: offsetP.error });
    const minP = parsePriceParam(req.query.min_price, 'min_price');
    if (minP.error) return res.status(422).json({ detail: minP.error });
    const maxP = parsePriceParam(req.query.max_price, 'max_price');
    if (maxP.error) return res.status(422).json({ detail: maxP.error });
    if (minP.value !== undefined && maxP.value !== undefined && minP.value > maxP.value) {
      return res.status(422).json({ detail: 'min_price cannot be greater than max_price' });
    }

    const filters = {
      category: req.query.category || undefined,
      minPrice: minP.value,
      maxPrice: maxP.value,
      search: (req.query.search || req.query.q || '').trim() || undefined,
    };

    const total = await db.count(filters);
    const items = await db.list(filters, limitP.value, offsetP.value);
    res.json({ total, limit: limitP.value, offset: offsetP.value, items });
  });

  app.get('/', (req, res) => {
    res.json({ service: 'product-data-service', health: '/health', products: '/products' });
  });

  return app;
}

module.exports = { createApp, createDb };