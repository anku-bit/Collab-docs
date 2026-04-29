const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const EXPIRE  = process.env.JWT_EXPIRE  || '7d';

exports.sign = (payload) => jwt.sign(payload, SECRET, { expiresIn: EXPIRE });

exports.verify = (token) => {
  try { return jwt.verify(token, SECRET); }
  catch { return null; }
};
