const router = require('express').Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const asyncHandler = require('express-async-handler');

// Search users by email (for adding collaborators)
router.get('/search', protect, asyncHandler(async (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json({ users: [] });

  const users = await User.find({
    $or: [
      { email: { $regex: q, $options: 'i' } },
      { name:  { $regex: q, $options: 'i' } },
    ],
    _id: { $ne: req.user._id },
  }).select('name email color').limit(10);

  res.json({ users });
}));

module.exports = router;
