const path = require('path');

function isPostgresUrl(url) {
  return url.startsWith('postgres://') || url.startsWith('postgresql://');
}

function buildWhere(filters, dialect) {
  const clauses = [];
  const params = [];
  const ph = () => (dialect === 'postgres' ? `$${params.length + 1}` : '?');

  if (filters.category) {
    clauses.push(`LOWER(category) = LOWER(${ph()})`);
    params.push(filters.category.trim());
  }
  if (filters.minPrice !== undefined) {
    clauses.push(`price >= ${ph()}`);
    params.push(filters.minPrice);
  }
  if (filters.maxPrice !== undefined) {
    clauses.push(`price <= ${ph()}`);
    params.push(filters.maxPrice);
  }
  if (filters.search) {
    const p1 = ph(); params.push(`%${filters.search}%`);
    const p2 = ph(); params.push(`%${filters.search}%`);
    clauses.push(`(LOWER(name) LIKE LOWER(${p1}) OR LOWER(description) LIKE LOWER(${p2}))`);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

function normalizeRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    category: row.category,
    price: Number(row.price),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

const INDEXES = [
  'CREATE INDEX IF NOT EXISTS ix_products_category ON products (category)',
  'CREATE INDEX IF NOT EXISTS ix_products_price ON products (price)',
  'CREATE INDEX IF NOT EXISTS ix_products_category_price ON products (category, price)',
  'CREATE INDEX IF NOT EXISTS ix_products_name ON products (name)',
];

function createDb(databaseUrl) {
  const url = databaseUrl || process.env.DATABASE_URL || 'sqlite:///./products.db';

  if (isPostgresUrl(url)) {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: url });
    return {
      dialect: 'postgres',
      async init() {
        await pool.query(`CREATE TABLE IF NOT EXISTS products (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          category VARCHAR(100) NOT NULL,
          price NUMERIC(10,2) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
        for (const sql of INDEXES) await pool.query(sql);
      },
      async healthCheck() { await pool.query('SELECT 1'); },
      async count(filters) {
        const { where, params } = buildWhere(filters, 'postgres');
        const r = await pool.query(`SELECT COUNT(*)::int AS c FROM products ${where}`, params);
        return r.rows[0].c;
      },
      async list(filters, limit, offset) {
        const { where, params } = buildWhere(filters, 'postgres');
        const r = await pool.query(
          `SELECT id, name, description, category, price, created_at FROM products ${where} ORDER BY id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, limit, offset]
        );
        return r.rows.map(normalizeRow);
      },
      async insertMany(products) {
        for (const p of products) {
          await pool.query(
            'INSERT INTO products (name, description, category, price) VALUES ($1,$2,$3,$4)',
            [p.name, p.description, p.category, p.price]
          );
        }
      },
      async close() { await pool.end(); },
    };
  }

  // SQLite fallback (local runs + tests) via Node's built-in node:sqlite.
  const { DatabaseSync } = require('node:sqlite');
  let filename = ':memory:';
  if (url !== ':memory:' && url !== 'sqlite::memory:') {
    filename = url.replace(/^sqlite:\/\//, '') || './products.db';
    // sqlite:///./products.db -> /./products.db after stripping the scheme;
    // that leading slash is part of the URL, not an absolute path.
    if (filename.startsWith('/./') || filename.startsWith('/../')) {
      filename = filename.slice(1);
    }
    if (filename !== ':memory:' && !path.isAbsolute(filename)) {
      filename = path.join(__dirname, '..', filename);
    }
  }
  const db = new DatabaseSync(filename);
  return {
    dialect: 'sqlite',
    async init() {
      db.exec(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        price NUMERIC(10,2) NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`);
      for (const sql of INDEXES) db.exec(sql);
    },
    async healthCheck() { db.prepare('SELECT 1').get(); },
    async count(filters) {
      const { where, params } = buildWhere(filters, 'sqlite');
      return db.prepare(`SELECT COUNT(*) AS c FROM products ${where}`).get(...params).c;
    },
    async list(filters, limit, offset) {
      const { where, params } = buildWhere(filters, 'sqlite');
      const rows = db.prepare(
        `SELECT id, name, description, category, price, created_at FROM products ${where} ORDER BY id LIMIT ? OFFSET ?`
      ).all(...params, limit, offset);
      return rows.map(normalizeRow);
    },
    async insertMany(products) {
      const stmt = db.prepare('INSERT INTO products (name, description, category, price) VALUES (?,?,?,?)');
      for (const p of products) stmt.run(p.name, p.description, p.category, p.price);
    },
    async close() { db.close(); },
  };
}

module.exports = { createDb };