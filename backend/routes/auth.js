// Sign up, log in, password reset, and "who am I".
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body } = require('express-validator');

const User = require('../models/User');
const List = require('../models/List');
const requireAuth = require('../middleware/auth');
const { validate, normalizePhone } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();

const DEFAULT_LISTS = ['Default', 'Personal', 'Shopping', 'Wishlist', 'Work'];

// A password needs 8+ characters with at least one letter and one number.
const passwordOk = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 100 && /[A-Za-z]/.test(v) && /\d/.test(v);

function makeToken(userId, remember) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: remember ? '30d' : '1d' });
}

// Creates the 5 starting lists for a brand-new user.
async function seedLists(userId) {
  await List.insertMany(DEFAULT_LISTS.map((name) => ({ user: userId, name, isDefault: name === 'Default' })));
}

// ---------- POST /api/auth/signup ----------
router.post(
  '/signup',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('NAME_INVALID'),
    body('email').trim().toLowerCase().isEmail().withMessage('EMAIL_INVALID'),
    body('password').custom(passwordOk).withMessage('PASSWORD_WEAK'),
    body('language').optional().isIn(['en', 'ne', 'zh', 'hi']).withMessage('LANGUAGE_INVALID'),
    body('theme').optional().isIn(['dark', 'light']).withMessage('SETTING_INVALID'),
    body('timezone').optional().isString().isLength({ max: 60 })
  ],
  validate,
  async (req, res, next) => {
    try {
      const { name, email, password, language, timezone, theme } = req.body;
      const phone = req.body.phone || {};

      const phoneInfo = normalizePhone(phone.countryCode, phone.number);
      if (!phoneInfo) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Some fields are invalid', [{ field: 'phone', code: 'PHONE_INVALID' }]);
      }

      if (await User.findOne({ email })) throw new ApiError(409, 'EMAIL_TAKEN', 'Email already registered');

      const user = await User.create({
        name,
        email,
        phone: { countryCode: phoneInfo.countryCode, number: phoneInfo.number, e164: phoneInfo.e164 },
        passwordHash: await bcrypt.hash(password, 10),
        language: language || 'en',
        settings: theme ? { theme } : undefined,
        timezone: timezone || 'UTC'
      });
      await seedLists(user._id);

      res.status(201).json({ token: makeToken(user._id, true), user: user.toPublic() });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- POST /api/auth/login ----------
router.post(
  '/login',
  [
    body('identifier').trim().notEmpty().withMessage('IDENTIFIER_REQUIRED'),
    body('password').notEmpty().withMessage('PASSWORD_REQUIRED')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { identifier, password, remember, timezone } = req.body;

      let user;
      if (identifier.includes('@')) {
        user = await User.findOne({ email: identifier.toLowerCase() });
      } else {
        // Phone login: "+9779841234567" matches the full number; digits only matches the national number.
        const compact = identifier.replace(/[\s()-]/g, '');
        const digits = compact.replace(/\D/g, '');
        if (compact.startsWith('+')) user = await User.findOne({ 'phone.e164': '+' + digits });
        else user = await User.findOne({ $or: [{ 'phone.number': digits }, { 'phone.number': digits.replace(/^0+/, '') }] });
      }

      // Same message for "no such user" and "wrong password" so attackers learn nothing.
      const ok = user && (await bcrypt.compare(password, user.passwordHash));
      if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong email/phone or password');

      if (timezone && typeof timezone === 'string' && timezone !== user.timezone) {
        user.timezone = timezone.slice(0, 60);
        await user.save();
      }
      res.json({ token: makeToken(user._id, !!remember), user: user.toPublic() });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- GET /api/auth/me ----------
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

// ---------- POST /api/auth/forgot-password ----------
router.post(
  '/forgot-password',
  [body('email').trim().toLowerCase().isEmail().withMessage('EMAIL_INVALID')],
  validate,
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email });
      if (user) {
        const token = crypto.randomBytes(32).toString('hex');
        // We store only a hash of the token, so a database leak can't be used to reset passwords.
        user.resetToken = crypto.createHash('sha256').update(token).digest('hex');
        user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await user.save();

        const base = (process.env.FRONTEND_URL || 'http://127.0.0.1:5500').split(',')[0].replace(/\/$/, '');
        const link = base + '/reset.html?token=' + token;

        if (process.env.SMTP_HOST) {
          try {
            const nodemailer = require('nodemailer');
            const transport = nodemailer.createTransport({
              host: process.env.SMTP_HOST,
              port: Number(process.env.SMTP_PORT) || 587,
              auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
            });
            await transport.sendMail({
              from: process.env.MAIL_FROM || process.env.SMTP_USER,
              to: user.email,
              subject: 'Reset your password',
              text: 'Open this link to choose a new password (valid for 1 hour):\n' + link
            });
          } catch (mailErr) {
            console.error('Could not send reset email:', mailErr.message);
            console.log('PASSWORD RESET LINK for ' + user.email + ': ' + link);
          }
        } else {
          // No email configured: print the link here so you can open it yourself.
          console.log('PASSWORD RESET LINK for ' + user.email + ': ' + link);
        }
      }
      // Always the same answer, so nobody can find out which emails are registered.
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// ---------- POST /api/auth/reset-password ----------
router.post(
  '/reset-password',
  [
    body('token').isString().notEmpty().withMessage('TOKEN_INVALID'),
    body('password').custom(passwordOk).withMessage('PASSWORD_WEAK')
  ],
  validate,
  async (req, res, next) => {
    try {
      const hash = crypto.createHash('sha256').update(req.body.token).digest('hex');
      const user = await User.findOne({ resetToken: hash, resetTokenExpires: { $gt: new Date() } });
      if (!user) throw new ApiError(400, 'RESET_TOKEN_INVALID', 'This reset link is invalid or has expired');

      user.passwordHash = await bcrypt.hash(req.body.password, 10);
      user.resetToken = null;
      user.resetTokenExpires = null;
      await user.save();
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
