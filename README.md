Product Data Service (JS)
Node + Express API for product data. PostgreSQL via Docker Compose, or SQLite for zero-config local runs. Indexes on category, price, (category, price), and name.
Endpoints
GET /health → {"status":"ok","database":"connected"} (503/degraded if DB is down)
GET /products — filters (all optional, combined with AND):
category, min_price, max_price, search (name + description), limit (1–100, default 20), offset (default 0). Returns {total, limit, offset, items}; total is the full filtered count. Invalid values (e.g. min_price > max_price, limit=0) → 422. Offset past the end → empty items with correct total.
curl "http://localhost:8000/products?category=electronics&min_price=50&max_price=150&limit=2"
curl "http://localhost:8000/products?search=wireless"
{"total":24,"limit":2,"offset":0,"items":[{"id":1,"name":"Wireless Headphones","description":"Bluetooth over-ear headphones with noise cancelling","category":"electronics","price":129.99,"created_at":"2026-11-30 02:37:00"}]}
Run locally
Docker + PostgreSQL:
docker compose up --build
Node + SQLite (Node 22+):
npm install
npm run seed   # tables, indexes, 24 sample products
npm start
For your own PostgreSQL, copy .env.example to .env and set DATABASE_URL.
Tests
npm test   # 9 tests: both endpoints, filters, pagination, failure cases