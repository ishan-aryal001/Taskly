// Protects routes: reads "Authorization: Bearer <token>", checks it, and sets req.userId.
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ApiError } = require('./errorHandler');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'AUTH_REQUIRED', 'Please log in');

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      throw new ApiError(401, 'TOKEN_INVALID', 'Session expired, please log in again');
    }

    const user = await User.findById(payload.id);
    if (!user) throw new ApiError(401, 'TOKEN_INVALID', 'Account no longer exists');

    req.userId = user._id; // every database query uses this, so users only see their own data
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireAuth;
