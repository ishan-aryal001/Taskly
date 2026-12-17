// Entry point of the API. Start it with:  npm start
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { startScheduler } = require('./services/scheduler');
const { initPush } = require('./services/pushService');

const app = express();

// Needed on Render/Railway etc. so rate limiting sees the real visitor IP behind their proxy.
app.set('trust proxy', 1);

// ---- Security headers ----
// "cross-origin" lets the frontend (another origin) read our API responses.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ---- CORS: which websites may call this API ----
// 1) the two Live Server addresses, 2) everything listed in FRONTEND_URL (comma separated),
// 3) in development only: addresses on your home network (so a phone on the same Wi-Fi works).
// A FRONTEND_URL entry may contain * as a wildcard, e.g. https://*.vercel.app (handy for Vercel preview links).
const isProd = process.env.NODE_ENV === 'production';
const exactOrigins = new Set(['http://127.0.0.1:5500', 'http://localhost:5500']);
const patternOrigins = [];
(process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean)
  .forEach((o) => {
    if (o.includes('*')) {
      const rx = o.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
      patternOrigins.push(new RegExp('^' + rx + '$', 'i'));
    } else exactOrigins.add(o);
  });
const LAN_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;

function originAllowed(origin) {
  return exactOrigins.has(origin) || patternOrigins.some((r) => r.test(origin)) || (!isProd && LAN_ORIGIN.test(origin));
}

app.use(
  cors({
    origin: (origin, callback) => {
      // No Origin header = not a browser (curl, Postman, server-to-server): allow.
      if (!origin || originAllowed(origin)) return callback(null, true);
      console.warn('CORS blocked an origin: ' + origin + '  (add it to FRONTEND_URL in backend/.env)');
      return callback(new Error('CORS_NOT_ALLOWED'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Backup files can be big, so allow up to 5 MB of JSON.
app.use(express.json({ limit: '5mb' }));

// ---- Rate limit the login-related routes (stops password guessing) ----
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === 'OPTIONS' || req.path === '/me',
  handler: (req, res) =>
    res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } })
});

// ---- Routes ----
app.get('/', (req, res) => res.json({ name: 'Taskly API', ok: true, health: '/api/health' }));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/user', require('./routes/user'));
app.use('/api/lists', require('./routes/lists'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/push', require('./routes/push'));
app.use('/api/data', require('./routes/data'));

app.use(notFound);
app.use(errorHandler);

// Render's free plan puts the service to sleep after ~15 minutes without visitors, and a sleeping
// server cannot send reminders. With KEEP_AWAKE=true the server visits its own /api/health every 10 minutes.
function keepAwake() {
  const url = process.env.RENDER_EXTERNAL_URL; // Render sets this automatically
  if (process.env.KEEP_AWAKE !== 'true' || !url) return;
  setInterval(() => {
    fetch(url + '/api/health').catch(() => {});
  }, 10 * 60 * 1000).unref();
  console.log('Keep-awake ping is ON (' + url + ')');
}

// ---- Start ----
async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    console.error('ERROR: JWT_SECRET is missing or too short. Set a long random text in backend/.env');
    process.exit(1);
  }
  await connectDB(); // prints "MongoDB connected" or exits with a clear message
  initPush();
  const port = process.env.PORT || 5000;
  const server = app.listen(port, () => {
    console.log('Server running on port ' + port);
    startScheduler();
    keepAwake();
    console.log('Allowed websites (CORS): ' + [...exactOrigins].concat(patternOrigins.map(String)).join(', '));
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.error('ERROR: Port ' + port + ' is already in use. Close the other program or change PORT in .env');
    else console.error(err);
    process.exit(1);
  });
}

// Only auto-start when run directly (node server.js); this lets tests import "app".
if (require.main === module) start();

module.exports = app;
