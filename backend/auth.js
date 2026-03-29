// Simple RBAC middleware using in-memory session tokens
// Roles:
//   admin       → full access: upload, search, edit, delete, manage users
//   analyst     → upload, search, edit (no delete, no user management)
//   store_staff → upload only for their own store_id

const { query } = require('./db');

const sessions = {};  // { token -> { userId, username, role, store_id } }

function generateToken() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function login(username, password) {
  const rows = query(
    `SELECT id, username, role, store_id FROM users WHERE username=? AND password=?`,
    [username, password]
  );
  if (rows.length === 0) throw new Error('Invalid username or password');
  const user  = rows[0];
  const token = generateToken();
  sessions[token] = {
    userId:   user.id,
    username: user.username,
    role:     user.role,
    store_id: user.store_id || null,
  };
  return { token, user: { username: user.username, role: user.role, store_id: user.store_id || null } };
}

function logout(token) {
  delete sessions[token];
}

function authenticate(req, res, next) {
  const token = req.headers['x-auth-token'];
  if (!token || !sessions[token]) {
    return res.status(401).json({ error: 'Not authenticated. Please log in.' });
  }
  req.user = sessions[token];
  next();
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Access denied. Required role: ${roles.join(' or ')}` });
    }
    next();
  };
}

module.exports = { login, logout, authenticate, authorize };
