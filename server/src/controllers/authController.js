const { User } = require('../models');
const { signAccessToken } = require('../services/tokenService');
const { asyncHandler, unauthorized, conflict } = require('../utils/http');

const register = asyncHandler(async (req, res) => {
  const name = req.body.name.trim();
  const email = req.body.email.trim().toLowerCase();

  if (await User.exists({ email })) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');

  const user = new User({ name, email });
  await user.setPassword(req.body.password);
  user.lastLoginAt = new Date();
  await user.save();

  res.status(201).json({ token: signAccessToken(user), user });
});

const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same message for unknown email and wrong password to avoid account enumeration
  const valid = user ? await user.verifyPassword(String(req.body.password)) : false;
  if (!user || !valid) throw unauthorized('Invalid email or password');

  user.lastLoginAt = new Date();
  await user.save();

  res.json({ token: signAccessToken(user), user });
});

const me = (req, res) => {
  res.json({ user: req.user });
};

/** Sign out of every session by invalidating all previously issued tokens. */
const logout = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.status(204).end();
});

module.exports = { register, login, me, logout };
