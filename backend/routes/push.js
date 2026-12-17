// Web Push: give the browser our public key, and store/remove its subscription.
const express = require('express');
const { body } = require('express-validator');

const User = require('../models/User');
const requireAuth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');
const { sendToUser, texts, isReady } = require('../services/pushService');

const router = express.Router();

// GET /api/push/public-key  (no login needed; the key is public by design)
router.get('/public-key', (req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY;
  if (!key) throw new ApiError(503, 'PUSH_NOT_CONFIGURED', 'Push notifications are not configured on the server');
  res.json({ publicKey: key });
});

// POST /api/push/subscribe
router.post(
  '/subscribe',
  requireAuth,
  [
    body('subscription.endpoint').isURL({ require_tld: false }).withMessage('SUBSCRIPTION_INVALID'),
    body('subscription.keys.p256dh').notEmpty().withMessage('SUBSCRIPTION_INVALID'),
    body('subscription.keys.auth').notEmpty().withMessage('SUBSCRIPTION_INVALID')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { endpoint, keys } = req.body.subscription;
      const user = req.user;
      // Replace an existing entry for the same device instead of adding a duplicate.
      user.pushSubscriptions = user.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
      user.pushSubscriptions.push({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } });
      if (user.pushSubscriptions.length > 10) user.pushSubscriptions = user.pushSubscriptions.slice(-10);
      await user.save();
      res.status(201).json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/push/unsubscribe  body: { endpoint }
router.delete('/unsubscribe', requireAuth, async (req, res, next) => {
  try {
    const endpoint = req.body && req.body.endpoint;
    const user = req.user;
    user.pushSubscriptions = endpoint ? user.pushSubscriptions.filter((s) => s.endpoint !== endpoint) : [];
    await user.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/push/test  - sends a test notification to this user's devices (used by the Settings page)
router.post('/test', requireAuth, async (req, res, next) => {
  try {
    if (!isReady()) throw new ApiError(503, 'PUSH_NOT_CONFIGURED', 'Push notifications are not configured on the server');
    const user = await User.findById(req.userId);
    const t = texts(user.language);
    const sent = await sendToUser(user, { type: 'test', title: t.reminder, body: t.test, tag: 'test', url: '/app.html', sound: user.settings.soundEnabled, vibration: user.settings.vibrationLevel });
    if (sent === 0) throw new ApiError(400, 'NO_SUBSCRIPTION', 'No device is subscribed yet');
    res.json({ ok: true, sent });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
