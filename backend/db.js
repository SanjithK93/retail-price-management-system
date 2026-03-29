const initSqlJs = require('sql.js');
const fs   = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'pricing.db');

let db = null;

async function getDB() {
  if (db) return db;

  const SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  // pricing_feeds — create only if missing (data already exists)
  db.run(`
    CREATE TABLE IF NOT EXISTS pricing_feeds (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id     TEXT NOT NULL,
      sku          TEXT NOT NULL,
      product_name TEXT NOT NULL,
      price        REAL NOT NULL,
      date         TEXT NOT NULL,
      uploaded_at  TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_pf_store_id    ON pricing_feeds(store_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_pf_sku         ON pricing_feeds(sku)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_pf_date        ON pricing_feeds(date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_pf_uploaded_at ON pricing_feeds(uploaded_at)`);

  // users table for RBAC
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      username   TEXT UNIQUE NOT NULL,
      password   TEXT NOT NULL,
      role       TEXT NOT NULL CHECK(role IN ('admin','analyst','store_staff')),
      store_id   TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Seed default users if none exist
  const existing = query(`SELECT COUNT(*) AS cnt FROM users`);
  if (parseInt(existing[0]?.cnt || 0) === 0) {
    db.run(`INSERT INTO users (username,password,role,store_id) VALUES ('admin','admin123','admin',NULL)`);
    db.run(`INSERT INTO users (username,password,role,store_id) VALUES ('analyst1','analyst123','analyst',NULL)`);
    db.run(`INSERT INTO users (username,password,role,store_id) VALUES ('store001','store123','store_staff','STORE001')`);
    db.run(`INSERT INTO users (username,password,role,store_id) VALUES ('store002','store123','store_staff','STORE002')`);
    console.log('Default users seeded.');
  }

  saveDB();
  console.log('SQLite DB (pricing.db) initialized.');
  return db;
}

function saveDB() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function query(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function run(sql, params = []) {
  db.run(sql, params);
  saveDB();
}

function batchInsert(records) {
  db.run('BEGIN TRANSACTION');
  const stmt = db.prepare(`
    INSERT INTO pricing_feeds (store_id, sku, product_name, price, date)
    VALUES (?,?,?,?,?)
    ON CONFLICT DO NOTHING
  `);
  for (const r of records) stmt.run(r);
  stmt.free();
  db.run('COMMIT');
  saveDB();
}

module.exports = { getDB, query, run, batchInsert, saveDB };
