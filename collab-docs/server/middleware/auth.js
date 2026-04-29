const { verify } = require('../utils/jwt');
const User = require('../models/User');

const protect = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No token provided' });
  }
  const decoded = verify(auth.split(' ')[1]);
  if (!decoded) return res.status(401).json({ message: 'Token invalid or expired' });

  const user = await User.findById(decoded.id);
  if (!user) return res.status(401).json({ message: 'User not found' });

  req.user = user;
  next();
};

const optionalAuth = async (req, res, next) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const decoded = verify(auth.split(' ')[1]);
    if (decoded) req.user = await User.findById(decoded.id);
  }
  next();
};

module.exports = { protect, optionalAuth };
