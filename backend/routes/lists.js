// Task lists. "All Lists" and "Finished" are views in the frontend, not stored lists.
const express = require('express');
const { body } = require('express-validator');

const List = require('../models/List');
const Task = require('../models/Task');
const requireAuth = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { ApiError } = require('../middleware/errorHandler');

const router = express.Router();
router.use(requireAuth);

const nameRule = body('name').trim().isLength({ min: 1, max: 40 }).withMessage('LIST_NAME_INVALID');

// GET /api/lists
router.get('/', async (req, res, next) => {
  try {
    const lists = await List.find({ user: req.userId }).sort({ createdAt: 1 });
    res.json({ lists });
  } catch (err) {
    next(err);
  }
});

// POST /api/lists
router.post('/', [nameRule], validate, async (req, res, next) => {
  try {
    const exists = await List.findOne({ user: req.userId, name: new RegExp('^' + escapeRegex(req.body.name) + '$', 'i') });
    if (exists) throw new ApiError(409, 'LIST_EXISTS', 'A list with this name already exists');
    const list = await List.create({ user: req.userId, name: req.body.name });
    res.status(201).json({ list });
  } catch (err) {
    next(err);
  }
});

// PUT /api/lists/:id  (rename)
router.put('/:id', [nameRule], validate, async (req, res, next) => {
  try {
    const list = await List.findOne({ _id: req.params.id, user: req.userId });
    if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', 'List not found');
    const dup = await List.findOne({
      user: req.userId,
      _id: { $ne: list._id },
      name: new RegExp('^' + escapeRegex(req.body.name) + '$', 'i')
    });
    if (dup) throw new ApiError(409, 'LIST_EXISTS', 'A list with this name already exists');
    list.name = req.body.name;
    await list.save();
    res.json({ list });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/lists/:id  (tasks inside move to the Default list)
router.delete('/:id', async (req, res, next) => {
  try {
    const list = await List.findOne({ _id: req.params.id, user: req.userId });
    if (!list) throw new ApiError(404, 'LIST_NOT_FOUND', 'List not found');
    if (list.isDefault) throw new ApiError(400, 'LIST_DEFAULT_PROTECTED', 'The Default list cannot be deleted');

    const fallback = await List.findOne({ user: req.userId, isDefault: true });
    await Task.updateMany({ user: req.userId, list: list._id }, { list: fallback._id });
    await list.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = router;
