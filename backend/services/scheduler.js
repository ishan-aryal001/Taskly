// Runs every minute: sends task reminders and the optional "Day summary".
const cron = require('node-cron');
const Task = require('../models/Task');
const User = require('../models/User');
const { sendToUser, texts, formatTime } = require('./pushService');

const MAX_REMINDER_MIN = 24 * 60; // the biggest "remind me" option (1 day before)

// "2026-12-14" for a moment in the given timezone
function localDateString(date, tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  } catch (e) {
    return date.toISOString().slice(0, 10);
  }
}

// "08:00" (24h) for a moment in the given timezone
function localTimeString(date, tz) {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  } catch (e) {
    return date.toISOString().slice(11, 16);
  }
}

// ---- 1) Task reminders ----
async function sendDueReminders() {
  const now = new Date();
  // Only look at tasks due within the next day (plus recent past) that still need a reminder.
  const candidates = await Task.find({
    completed: false,
    notified: false,
    dueDate: { $ne: null, $lte: new Date(now.getTime() + MAX_REMINDER_MIN * 60000) },
    reminderMinutesBefore: { $ne: null }
  }).limit(500);

  for (const task of candidates) {
    const remindAt = new Date(task.dueDate.getTime() - task.reminderMinutesBefore * 60000);
    if (remindAt > now) continue; // not time yet

    // Claim the task first. If another run already claimed it, claimed is null, so no duplicates.
    const claimed = await Task.findOneAndUpdate({ _id: task._id, notified: false }, { notified: true });
    if (!claimed) continue;

    // Reminders that are more than a day late (server was off) are skipped quietly.
    if (now.getTime() - remindAt.getTime() > MAX_REMINDER_MIN * 60000) continue;

    const user = await User.findById(task.user);
    if (!user || !user.settings.notificationsEnabled) continue;

    const t = texts(user.language);
    const when = task.reminderMinutesBefore === 0 ? t.dueNow : t.dueAt(formatTime(task.dueDate, user));
    await sendToUser(user, {
      type: 'task',
      title: t.reminder + ': ' + task.title,
      body: when,
      tag: String(task._id),
      url: '/app.html',
      sound: user.settings.soundEnabled,
      vibration: user.settings.vibrationLevel
    });
  }
}

// ---- 2) Day summary ----
async function sendDaySummaries() {
  const now = new Date();
  const users = await User.find({
    'settings.daySummaryEnabled': true,
    'settings.notificationsEnabled': true,
    'pushSubscriptions.0': { $exists: true }
  });

  for (const user of users) {
    const tz = user.timezone || 'UTC';
    const today = localDateString(now, tz);
    if (user.lastSummaryDate === today) continue;

    // Send once, at the chosen time or up to 10 minutes later (in case the server was busy).
    const nowHM = localTimeString(now, tz);
    const [h, m] = (user.settings.daySummaryTime || '08:00').split(':').map(Number);
    const [nh, nm] = nowHM.split(':').map(Number);
    const diff = nh * 60 + nm - (h * 60 + m);
    if (diff < 0 || diff > 10) continue;

    // Find unfinished tasks that are due today (in the user's timezone).
    const around = await Task.find({
      user: user._id,
      completed: false,
      dueDate: { $gte: new Date(now.getTime() - 36 * 3600000), $lte: new Date(now.getTime() + 36 * 3600000) }
    }).sort({ dueDate: 1 });
    const todays = around.filter((tk) => localDateString(tk.dueDate, tz) === today);

    user.lastSummaryDate = today;
    await user.save();
    if (todays.length === 0) continue;

    const t = texts(user.language);
    const lines = todays.slice(0, 5).map((tk) => formatTime(tk.dueDate, user) + ' ' + tk.title);
    await sendToUser(user, {
      type: 'summary',
      title: t.summary,
      body: t.summaryBody(todays.length) + '\n' + lines.join('\n'),
      tag: 'day-summary',
      url: '/app.html',
      sound: user.settings.soundEnabled,
      vibration: user.settings.vibrationLevel
    });
  }
}

let running = false;

function startScheduler() {
  cron.schedule('* * * * *', async () => {
    if (running) return; // never run two rounds at once
    running = true;
    try {
      await sendDueReminders();
      await sendDaySummaries();
    } catch (err) {
      console.error('Scheduler error:', err.message);
    } finally {
      running = false;
    }
  });
  console.log('Reminder scheduler started (every minute)');
}

module.exports = { startScheduler, sendDueReminders, sendDaySummaries };
