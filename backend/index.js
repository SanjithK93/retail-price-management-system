const express = require('express');
const cors    = require('cors');
const multer  = require('multer');
const { parse } = require('csv-parse/sync');
const { getDB, query, run, batchInsert } = require('./db');
const { login, logout, authenticate, authorize } = require('./auth');

const app  = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

// ── AUTH ──────────────────────────────────────────────────────────────────────

app.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: 'Username and password are required' });
  try {
    const result = login(username, password);
    res.json(result);
  } catch (err) {
    res.status(401).json({ error: err.message });
  }
});

app.post('/auth/logout', authenticate, (req, res) => {
  logout(req.headers['x-auth-token']);
  res.json({ success: true });
});

app.get('/auth/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

// ── USER MANAGEMENT (admin only) ──────────────────────────────────────────────

app.get('/users', authenticate, authorize('admin'), (req, res) => {
  try {
    const rows = query(`SELECT id, username, role, store_id, created_at FROM users ORDER BY id`);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/users', authenticate, authorize('admin'), (req, res) => {
  const { username, password, role, store_id } = req.body;
  if (!username || !password || !role)
    return res.status(400).json({ error: 'username, password and role are required' });
  if (!['admin','analyst','store_staff'].includes(role))
    return res.status(400).json({ error: 'role must be admin, analyst, or store_staff' });
  if (role === 'store_staff' && !store_id)
    return res.status(400).json({ error: 'store_id is required for store_staff' });
  try {
    run(
      `INSERT INTO users (username, password, role, store_id) VALUES (?,?,?,?)`,
      [username, password, role, store_id || null]
    );
    const created = query(`SELECT id, username, role, store_id FROM users WHERE username=?`, [username]);
    res.status(201).json(created[0]);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Username already exists' });
    res.status(500).json({ error: err.message });
  }
});

app.delete('/users/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    run(`DELETE FROM users WHERE id=?`, [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── UPLOAD (admin + analyst + store_staff) ────────────────────────────────────

app.post('/upload', authenticate, authorize('admin','analyst','store_staff'),
  upload.single('file'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    let rawData;
    try {
      rawData = parse(req.file.buffer.toString(), {
        columns: true, skip_empty_lines: true, trim: true
      });
    } catch (err) {
      return res.status(400).json({ error: 'Invalid CSV: ' + err.message });
    }

    const records = [];
    const errors  = [];

    rawData.forEach((row, i) => {
      const store_id     = row['Store ID']     || row['store_id']     || row['StoreID']     || '';
      const sku          = row['SKU']          || row['sku']          || '';
      const product_name = row['Product Name'] || row['product_name'] || row['ProductName'] || '';
      const priceRaw     = row['Price']        || row['price']        || '';
      const date         = row['Date']         || row['date']         || '';
      const price        = parseFloat(priceRaw);

      if (!store_id || !sku || !product_name || isNaN(price) || !date) {
        errors.push(`Row ${i + 2}: missing or invalid fields`);
        return;
      }
      if (req.user.role === 'store_staff' && store_id !== req.user.store_id) {
        errors.push(`Row ${i + 2}: store_staff can only upload for their own store (${req.user.store_id})`);
        return;
      }
      records.push([store_id, sku, product_name, price, date]);
    });

    if (records.length === 0)
      return res.status(400).json({ error: 'No valid records found', errors });

    try {
      batchInsert(records);
      res.json({ inserted: records.length, skipped: errors.length, errors });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

// ── GET /prices (admin + analyst) ─────────────────────────────────────────────

app.get('/prices', authenticate, authorize('admin','analyst'), (req, res) => {
  const {
    store_id = '', sku = '', product_name = '',
    date_from = '', date_to = '',
    page = 1, limit = 50
  } = req.query;

  const offset     = (parseInt(page) - 1) * parseInt(limit);
  const conditions = [];
  const params     = [];

  if (store_id)     { conditions.push(`store_id LIKE ?`);     params.push(`%${store_id}%`); }
  if (sku)          { conditions.push(`sku LIKE ?`);          params.push(`%${sku}%`); }
  if (product_name) { conditions.push(`product_name LIKE ?`); params.push(`%${product_name}%`); }
  if (date_from)    { conditions.push(`date >= ?`);           params.push(date_from); }
  if (date_to)      { conditions.push(`date <= ?`);           params.push(date_to); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const countRows = query(`SELECT COUNT(*) AS cnt FROM pricing_feeds ${where}`, params);
    const total     = parseInt(countRows[0]?.cnt || 0);
    const dataRows  = query(
      `SELECT * FROM pricing_feeds ${where} ORDER BY uploaded_at DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    res.json({
      data: dataRows,
      total,
      page:       parseInt(page),
      limit:      parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /prices/:id (admin + analyst) ─────────────────────────────────────────

app.put('/prices/:id', authenticate, authorize('admin','analyst'), (req, res) => {
  const { id } = req.params;
  const { store_id, sku, product_name, price, date } = req.body;
  if (!store_id || !sku || !product_name || isNaN(parseFloat(price)) || !date)
    return res.status(400).json({ error: 'All fields are required and must be valid' });
  try {
    run(
      `UPDATE pricing_feeds SET store_id=?, sku=?, product_name=?, price=?, date=? WHERE id=?`,
      [store_id, sku, product_name, parseFloat(price), date, id]
    );
    const updated = query(`SELECT * FROM pricing_feeds WHERE id=?`, [id]);
    if (!updated.length) return res.status(404).json({ error: 'Record not found' });
    res.json(updated[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /prices/:id (admin only) ───────────────────────────────────────────

app.delete('/prices/:id', authenticate, authorize('admin'), (req, res) => {
  try {
    run(`DELETE FROM pricing_feeds WHERE id=?`, [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── START ─────────────────────────────────────────────────────────────────────

getDB().then(() => {
  app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));
}).catch(err => { console.error('DB init failed:', err); process.exit(1); });
