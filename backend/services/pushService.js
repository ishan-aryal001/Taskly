// Sends Web Push notifications and holds the notification texts in 4 languages.
const webpush = require('web-push');

let pushReady = false;

// Call once at startup. Does nothing (but logs) if VAPID keys are missing.
function initPush() {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    console.warn('Web Push is OFF: set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (run "npm run generate-keys").');
    return false;
  }
  try {
    webpush.setVapidDetails(VAPID_SUBJECT || 'mailto:admin@example.com', VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    pushReady = true;
    console.log('Web Push is ON');
  } catch (err) {
    console.warn('Web Push is OFF: invalid VAPID keys (' + err.message + ')');
  }
  return pushReady;
}

const LOCALES = { en: 'en-US', ne: 'ne-NP', zh: 'zh-CN', hi: 'hi-IN' };

const TEXT = {
  en: {
    reminder: 'Task reminder',
    dueNow: 'Due now',
    dueAt: (t) => 'Due at ' + t,
    summary: 'Your day',
    summaryBody: (n) => (n === 1 ? 'You have 1 task today' : 'You have ' + n + ' tasks today'),
    test: 'Notifications are working!'
  },
  ne: {
    reminder: 'कार्य सम्झना',
    dueNow: 'अहिले नै गर्नुपर्ने',
    dueAt: (t) => t + ' मा गर्नुपर्ने',
    summary: 'तपाईंको दिन',
    summaryBody: (n) => 'आज तपाईंसँग ' + n + ' कार्य छन्',
    test: 'सूचनाहरू काम गर्दैछन्!'
  },
  zh: {
    reminder: '任务提醒',
    dueNow: '现在到期',
    dueAt: (t) => '到期时间 ' + t,
    summary: '今日待办',
    summaryBody: (n) => '今天有 ' + n + ' 个任务',
    test: '通知功能正常！'
  },
  hi: {
    reminder: 'कार्य अनुस्मारक',
    dueNow: 'अभी देय',
    dueAt: (t) => t + ' बजे देय',
    summary: 'आपका दिन',
    summaryBody: (n) => 'आज आपके ' + n + ' कार्य हैं',
    test: 'सूचनाएँ काम कर रही हैं!'
  }
};

function texts(lang) {
  return TEXT[lang] || TEXT.en;
}

// Formats a Date as a short time in the user's language, timezone and 12/24h setting.
function formatTime(date, user) {
  try {
    return new Intl.DateTimeFormat(LOCALES[user.language] || 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: user.settings && user.settings.timeFormat === '24' ? false : true,
      timeZone: user.timezone || 'UTC'
    }).format(date);
  } catch (e) {
    return date.toISOString().slice(11, 16);
  }
}

// Sends one payload to all of a user's devices. Removes dead subscriptions.
// Returns how many devices accepted it.
async function sendToUser(user, payload) {
  if (!pushReady || !user.pushSubscriptions || user.pushSubscriptions.length === 0) return 0;
  const body = JSON.stringify(payload);
  const dead = [];
  let sent = 0;
  await Promise.all(
    user.pushSubscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }, body);
        sent++;
      } catch (err) {
        // 404/410 = the browser unsubscribed, so we forget it
        if (err.statusCode === 404 || err.statusCode === 410) dead.push(sub.endpoint);
        else console.warn('Push failed:', err.statusCode || err.message);
      }
    })
  );
  if (dead.length) {
    user.pushSubscriptions = user.pushSubscriptions.filter((s) => !dead.includes(s.endpoint));
    await user.save();
  }
  return sent;
}

module.exports = { initPush, sendToUser, texts, formatTime, isReady: () => pushReady };
