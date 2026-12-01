const express = require('express');
const auth = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post(
  '/register',
  validateBody({
    name: { type: 'string', required: true, min: 2, max: 80 },
    email: { type: 'string', required: true, max: 254, pattern: EMAIL, patternMessage: 'email must be a valid email address' },
    password: { type: 'string', required: true, min: 8, max: 128 },
  }),
  auth.register
);

router.post(
  '/login',
  validateBody({
    email: { type: 'string', required: true, max: 254 },
    password: { type: 'string', required: true, max: 128 },
  }),
  auth.login
);

router.get('/me', authenticate, auth.me);
router.post('/logout', authenticate, auth.logout);

module.exports = router;
