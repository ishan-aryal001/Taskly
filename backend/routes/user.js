// Profile, password, settings and account deletion (all need a login).
const express = require('express');
const bcrypt = require('bcryptjs');
const { body } = require('express-validator');

const User = require('../models/User');
const List = require('../models/List');
const Task = require('../models/Task');
const requireAuth = require('../middleware/auth');
const { validate, normalizePhone } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth);

const passwordOk = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 100 && /[A-Za-z]/.test(v) && /\d/.test(v);

// ---------- PUT /api/user/profile ----------
// Any of: name, email, phone { countryCode, number }, language. Only the sent fields change.
router.put(
  '/profile',
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('NAME_INVALID'),
    body('email').optional().trim().toLowerCase().isEmail().withMessage('EMAIL_INVALID'),
    body('language').optional().isIn(['en', 'ne', 'zh', 'hi']).withMessage('LANGUAGE_INVALID')
  ],
  validate,
  async (req, res, next) => {
    try {
      const user = req.user;
      const { name, email, phone, language } = req.body;

      if (email && email !== user.email) {
        if (await User.findOne({ email, _id: { $ne: user._id } })) throw new ApiError(409, 'EMAIL_TAKEN', 'Email already registered');
        user.email = email;
      }
      if (name) user.name = name;
      if (language) user.language = language;
      if (phone) {
        const info = normalizePhone(phone.countryCode, phone.number);
        if (!info) throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field: 'phone', code: 'PHONE_INVALID' }]);
        user.phone = { countryCode: info.countryCode, number: info.number, e164: info.e164 };
      }
      await user.save();
      res.json({ user: user.toPublic() });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- PUT /api/user/password ----------
router.put(
  '/password',
  [
    body('currentPassword').notEmpty().withMessage('PASSWORD_REQUIRED'),
    body('newPassword').custom(passwordOk).withMessage('PASSWORD_WEAK')
  ],
  validate,
  async (req, res, next) => {
    try {
      const user = req.user;
      if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
        throw new ApiError(401, 'CURRENT_PASSWORD_WRONG', 'Current password is wrong');
      }
      user.passwordHash = await bcrypt.hash(req.body.newPassword, 10);
      await user.save();
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- PUT /api/user/settings ----------
router.put(
  '/settings',
  [
    body('theme').optional().isIn(['dark', 'light']).withMessage('SETTING_INVALID'),
    body('timeFormat').optional().isIn(['12', '24']).withMessage('SETTING_INVALID'),
    body('firstDayOfWeek').optional().isIn(['monday', 'sunday']).withMessage('SETTING_INVALID'),
    body('sortOrder').optional().isIn(['due_alpha', 'due', 'alpha', 'priority', 'created']).withMessage('SETTING_INVALID'),
    body('notificationsEnabled').optional().isBoolean().withMessage('SETTING_INVALID'),
    body('soundEnabled').optional().isBoolean().withMessage('SETTING_INVALID'),
    body('voiceEnabled').optional().isBoolean().withMessage('SETTING_INVALID'),
    body('vibrationLevel').optional().isIn(['off', 'low', 'medium', 'high']).withMessage('SETTING_INVALID'),
    body('daySummaryEnabled').optional().isBoolean().withMessage('SETTING_INVALID'),
    body('daySummaryTime').optional().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('SETTING_INVALID'),
    body('scrollToRepeated').optional().isBoolean().withMessage('SETTING_INVALID'),
    body('timezone').optional().isString().isLength({ max: 60 })
  ],
  validate,
  async (req, res, next) => {
    try {
      const user = req.user;
      const allowed = ['theme', 'timeFormat', 'firstDayOfWeek', 'sortOrder', 'notificationsEnabled', 'soundEnabled',
        'voiceEnabled', 'vibrationLevel', 'daySummaryEnabled', 'daySummaryTime', 'scrollToRepeated'];
      for (const key of allowed) {
        if (req.body[key] !== undefined) user.settings[key] = req.body[key];
      }
      if (req.body.timezone) user.timezone = req.body.timezone;
      user.markModified('settings');
      await user.save();
      res.json({ user: user.toPublic() });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- DELETE /api/user ----------
// Needs the password as a final safety check. Removes the user, their lists and their tasks.
router.delete('/', [body('password').notEmpty().withMessage('PASSWORD_REQUIRED')], validate, async (req, res, next) => {
  try {
    if (!(await bcrypt.compare(req.body.password, req.user.passwordHash))) {
      throw new ApiError(401, 'CURRENT_PASSWORD_WRONG', 'Password is wrong');
    }
    await Task.deleteMany({ user: req.userId });
    await List.deleteMany({ user: req.userId });
    await User.deleteOne({ _id: req.userId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
