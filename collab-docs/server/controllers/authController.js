const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const { sign } = require('../utils/jwt');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ message: 'All fields required' });

  if (await User.findOne({ email }))
    return res.status(400).json({ message: 'Email already registered' });

  const user = await User.create({ name, email, password });
  res.status(201).json({ token: sign({ id: user._id }), user: user.toSafe() });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password)))
    return res.status(401).json({ message: 'Invalid credentials' });

  user.lastSeen = Date.now();
  await user.save({ validateBeforeSave: false });

  res.json({ token: sign({ id: user._id }), user: user.toSafe() });
});

exports.getMe = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toSafe() });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, avatar } = req.body;
  Object.assign(req.user, { name, avatar });
  await req.user.save({ validateBeforeSave: false });
  res.json({ user: req.user.toSafe() });
});
