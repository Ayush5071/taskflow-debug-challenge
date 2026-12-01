const express = require('express');
const users = require('../controllers/userController');
const { User } = require('../models');
const { authenticate } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

router.get('/me', users.getProfile);
router.patch(
  '/me',
  validateBody(
    {
      name: { type: 'string', min: 2, max: 80 },
      title: { type: 'string', max: 80 },
      bio: { type: 'string', max: 500 },
      avatarColor: { type: 'string', enum: User.AVATAR_COLORS },
    },
    { partial: true }
  ),
  users.updateProfile
);
router.patch(
  '/me/password',
  validateBody({
    currentPassword: { type: 'string', required: true, max: 128 },
    newPassword: { type: 'string', required: true, min: 8, max: 128 },
  }),
  users.changePassword
);
router.get('/me/tasks', users.myTasks);

module.exports = router;
