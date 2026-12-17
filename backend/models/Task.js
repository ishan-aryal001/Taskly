const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    list: { type: mongoose.Schema.Types.ObjectId, ref: 'List', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    notes: { type: String, default: '', maxlength: 2000 },
    dueDate: { type: Date, default: null },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    repeat: { type: String, enum: ['none', 'daily', 'weekly', 'monthly'], default: 'none' },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
    // null = no reminder, 0 = at due time, otherwise minutes before the due time
    reminderMinutesBefore: { type: Number, default: null },
    notified: { type: Boolean, default: false } // true once the push reminder was sent
  },
  { timestamps: true }
);

taskSchema.index({ user: 1, completed: 1, dueDate: 1 });

module.exports = mongoose.model('Task', taskSchema);
