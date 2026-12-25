// backend/src/middleware/auth.js
const jwt = require('jsonwebtoken');

const isProd = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (isProd ? null : 'expense_tracker_secret_2024');

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production environment');
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required. No token provided.' });
  }

  try {
    const token = header.split(' ')[1];
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.id;
    req.user = payload;
    next();
  } catch (err) {
    console.error('Auth middleware verification failure:', err.message);
    return res.status(401).json({ message: 'Invalid or expired session token.' });
  }
}

module.exports = authMiddleware;