// Backup (download everything as JSON) and Restore (upload that JSON).
const express = require('express');
const { body } = require('express-validator');

const List = require('../models/List');
const Task = require('../models/Task');
const requireAuth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth);

// GET /api/data/backup
router.get('/backup', async (req, res, next) => {
  try {
    const lists = await List.find({ user: req.userId }).sort({ createdAt: 1 }).lean();
    const tasks = await Task.find({ user: req.userId }).lean();
    const nameById = {};
    lists.forEach((l) => (nameById[String(l._id)] = l.name));

    res.json({
      app: 'todo-app',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: req.user.toPublic().settings,
      lists: lists.map((l) => ({ name: l.name, isDefault: l.isDefault })),
      // Tasks refer to lists by NAME so the file can be restored into any account.
      tasks: tasks.map((t) => ({
        list: nameById[String(t.list)] || 'Default',
        title: t.title,
        notes: t.notes,
        dueDate: t.dueDate,
        priority: t.priority,
        repeat: t.repeat,
        completed: t.completed,
        completedAt: t.completedAt,
        reminderMinutesBefore: t.reminderMinutesBefore,
        createdAt: t.createdAt
      }))
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/data/restore   body: the JSON produced by backup. Replaces current lists and tasks.
router.post(
  '/restore',
  [
    body('lists').isArray({ max: 200 }).withMessage('BACKUP_INVALID'),
    body('tasks').isArray({ max: 20000 }).withMessage('BACKUP_INVALID')
  ],
  validate,
  async (req, res, next) => {
    try {
      const { lists, tasks } = req.body;
      const PRI = ['low', 'medium', 'high'];
      const REP = ['none', 'daily', 'weekly', 'monthly'];
      const REM = [0, 5, 15, 30, 60, 1440];
      const toDate = (v) => {
        if (!v) return null;
        const d = new Date(v);
        return isNaN(d.getTime()) ? null : d;
      };

      // Build a clean list of names: always includes "Default".
      const names = [];
      const add = (n) => {
        const s = String(n || '').trim().slice(0, 40);
        if (s && !names.some((x) => x.toLowerCase() === s.toLowerCase())) names.push(s);
      };
      add('Default');
      lists.forEach((l) => add(l && l.name));
      tasks.forEach((t) => add(t && t.list));

      // Everything is checked BEFORE we delete anything, so a bad file can't wipe the account.
      const cleanTasks = [];
      for (const t of tasks) {
        const title = t && String(t.title || '').trim().slice(0, 200);
        if (!title) continue;
        cleanTasks.push({
          list: String(t.list || 'Default').trim().slice(0, 40) || 'Default',
          title,
          notes: String(t.notes || '').slice(0, 2000),
          dueDate: toDate(t.dueDate),
          priority: PRI.includes(t.priority) ? t.priority : 'medium',
          repeat: REP.includes(t.repeat) ? t.repeat : 'none',
          completed: !!t.completed,
          completedAt: toDate(t.completedAt),
          reminderMinutesBefore: t.reminderMinutesBefore === null || t.reminderMinutesBefore === undefined || !REM.includes(Number(t.reminderMinutesBefore)) ? null : Number(t.reminderMinutesBefore)
        });
      }

      await Task.deleteMany({ user: req.userId });
      await List.deleteMany({ user: req.userId });
      const created = await List.insertMany(names.map((n) => ({ user: req.userId, name: n, isDefault: n.toLowerCase() === 'default' })));
      const idByName = {};
      created.forEach((l) => (idByName[l.name.toLowerCase()] = l._id));

      if (cleanTasks.length) {
        await Task.insertMany(
          cleanTasks.map((t) => ({
            ...t,
            user: req.userId,
            list: idByName[t.list.toLowerCase()] || idByName['default'],
            notified: t.dueDate ? t.dueDate < new Date() : false // old tasks should not fire reminders
          }))
        );
      }
      res.json({ ok: true, lists: created.length, tasks: cleanTasks.length });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
