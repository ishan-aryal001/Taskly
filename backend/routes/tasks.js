// Tasks: list, create, edit, delete, and tick/untick.
const express = require('express');
const mongoose = require('mongoose');
const { body } = require('express-validator');

const Task = require('../models/Task');
const List = require('../models/List');
const requireAuth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth);

const REMINDERS = [0, 5, 15, 30, 60, 1440]; // minutes before the due time

// Rules shared by create and edit. On edit every field is optional.
function taskRules(isCreate) {
  const opt = (chain) => (isCreate ? chain : chain.optional());
  return [
    isCreate
      ? body('title').trim().isLength({ min: 1, max: 200 }).withMessage('TITLE_REQUIRED')
      : body('title').optional().trim().isLength({ min: 1, max: 200 }).withMessage('TITLE_REQUIRED'),
    body('notes').optional().isString().isLength({ max: 2000 }).withMessage('NOTES_TOO_LONG'),
    body('dueDate').optional({ nullable: true }).isISO8601().withMessage('DATE_INVALID'),
    body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('PRIORITY_INVALID'),
    body('repeat').optional().isIn(['none', 'daily', 'weekly', 'monthly']).withMessage('REPEAT_INVALID'),
    body('reminderMinutesBefore')
      .optional({ nullable: true })
      .custom((v) => REMINDERS.includes(Number(v)))
      .withMessage('REMINDER_INVALID'),
    body('list').optional({ nullable: true }).custom((v) => mongoose.isValidObjectId(v)).withMessage('LIST_INVALID')
  ];
}

// Moves a date forward by one repeat step. Monthly keeps the day where possible (31st -> last day).
function addRepeat(date, repeat) {
  const d = new Date(date);
  if (repeat === 'daily') d.setDate(d.getDate() + 1);
  else if (repeat === 'weekly') d.setDate(d.getDate() + 7);
  else if (repeat === 'monthly') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  return d;
}

// ---------- GET /api/tasks?list=&search=&sort=&completed= ----------
router.get('/', async (req, res, next) => {
  try {
    const { list, search, sort, completed } = req.query;
    const filter = { user: req.userId }; // always limited to the logged-in user

    if (list && list !== 'all') {
      if (!mongoose.isValidObjectId(list)) throw new ApiError(400, 'INVALID_ID', 'Invalid list id');
      filter.list = list;
    }
    if (completed === 'true') filter.completed = true;
    else if (completed === 'false') filter.completed = false;

    if (search && String(search).trim()) {
      const rx = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { notes: rx }];
    }

    const tasks = await Task.find(filter).populate('list', 'name').lean();

    // Sorting is done here (not in MongoDB) so tasks without a due date always go last.
    const due = (t) => (t.dueDate ? new Date(t.dueDate).getTime() : Infinity);
    const alpha = (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
    const prio = { high: 0, medium: 1, low: 2 };
    const sorters = {
      due_alpha: (a, b) => (due(a) === due(b) ? alpha(a, b) : due(a) < due(b) ? -1 : 1),
      due: (a, b) => (due(a) === due(b) ? new Date(a.createdAt) - new Date(b.createdAt) : due(a) < due(b) ? -1 : 1),
      alpha,
      priority: (a, b) => prio[a.priority] - prio[b.priority] || (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : 0),
      created: (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    };
    tasks.sort(sorters[sort] || sorters.due_alpha);

    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

// ---------- POST /api/tasks ----------
router.post('/', taskRules(true), validate, async (req, res, next) => {
  try {
    const b = req.body;

    // Use the chosen list (must be this user's own) or fall back to the Default list.
    let list;
    if (b.list) list = await List.findOne({ _id: b.list, user: req.userId });
    else list = await List.findOne({ user: req.userId, isDefault: true });
    if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', 'List not found');

    const task = await Task.create({
      user: req.userId,
      list: list._id,
      title: b.title,
      notes: b.notes || '',
      dueDate: b.dueDate ? new Date(b.dueDate) : null,
      priority: b.priority || 'medium',
      repeat: b.repeat || 'none',
      reminderMinutesBefore: b.reminderMinutesBefore === undefined || b.reminderMinutesBefore === null ? null : Number(b.reminderMinutesBefore)
    });
    await task.populate('list', 'name');
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

// ---------- PUT /api/tasks/:id ----------
router.put('/:id', taskRules(false), validate, async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.userId });
    if (!task) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');
    const b = req.body;

    if (b.list) {
      const list = await List.findOne({ _id: b.list, user: req.userId });
      if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', 'List not found');
      task.list = list._id;
    }
    if (b.title !== undefined) task.title = b.title;
    if (b.notes !== undefined) task.notes = b.notes;
    if (b.priority !== undefined) task.priority = b.priority;
    if (b.repeat !== undefined) task.repeat = b.repeat;

    // A changed due date or reminder must be able to notify again.
    if (b.dueDate !== undefined) {
      task.dueDate = b.dueDate ? new Date(b.dueDate) : null;
      task.notified = false;
    }
    if (b.reminderMinutesBefore !== undefined) {
      task.reminderMinutesBefore = b.reminderMinutesBefore === null ? null : Number(b.reminderMinutesBefore);
      task.notified = false;
    }

    await task.save();
    await task.populate('list', 'name');
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

// ---------- DELETE /api/tasks/:id ----------
router.delete('/:id', async (req, res, next) => {
  try {
    const result = await Task.deleteOne({ _id: req.params.id, user: req.userId });
    if (result.deletedCount === 0) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ---------- PATCH /api/tasks/:id/toggle ----------
// Completing a repeating task also creates the next occurrence ("next" in the response).
router.patch('/:id/toggle', async (req, res, next) => {
  try {
    const task = await Task.findOne({ _id: req.params.id, user: req.userId });
    if (!task) throw new ApiError(404, 'TASK_NOT_FOUND', 'Task not found');

    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date() : null;
    await task.save();

    let nextTask = null;
    if (task.completed && task.repeat !== 'none' && task.dueDate) {
      let nextDue = addRepeat(task.dueDate, task.repeat);
      // If the old task was long overdue, skip ahead so the new one is in the future.
      for (let i = 0; i < 1000 && nextDue <= new Date(); i++) nextDue = addRepeat(nextDue, task.repeat);
      nextTask = await Task.create({
        user: task.user,
        list: task.list,
        title: task.title,
        notes: task.notes,
        dueDate: nextDue,
        priority: task.priority,
        repeat: task.repeat,
        reminderMinutesBefore: task.reminderMinutesBefore
      });
      await nextTask.populate('list', 'name');
    }

    await task.populate('list', 'name');
    res.json({ task, next: nextTask });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
