const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: {
      countryCode: { type: String, default: '+977' }, // e.g. "+977"
      number: { type: String, default: '' },          // national number, digits only
      e164: { type: String, default: '', index: true } // full number, e.g. "+9779841234567"
    },
    passwordHash: { type: String, required: true },
    language: { type: String, enum: ['en', 'ne', 'zh', 'hi'], default: 'en' },
    settings: {
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      timeFormat: { type: String, enum: ['12', '24'], default: '12' },
      firstDayOfWeek: { type: String, enum: ['monday', 'sunday'], default: 'monday' },
      sortOrder: { type: String, enum: ['due_alpha', 'due', 'alpha', 'priority', 'created'], default: 'due_alpha' },
      notificationsEnabled: { type: Boolean, default: true },
      soundEnabled: { type: Boolean, default: true },
      voiceEnabled: { type: Boolean, default: false },
      vibrationLevel: { type: String, enum: ['off', 'low', 'medium', 'high'], default: 'medium' },
      daySummaryEnabled: { type: Boolean, default: false },
      daySummaryTime: { type: String, default: '08:00' }, // HH:mm in the user's timezone
      scrollToRepeated: { type: Boolean, default: false }
    },
    timezone: { type: String, default: 'UTC' }, // browser timezone, used for the day summary
    lastSummaryDate: { type: String, default: '' }, // YYYY-MM-DD already summarised
    pushSubscriptions: [
      {
        endpoint: { type: String, required: true },
        keys: { p256dh: String, auth: String }
      }
    ],
    resetToken: { type: String, default: null },
    resetTokenExpires: { type: Date, default: null }
  },
  { timestamps: true } // adds createdAt and updatedAt
);

// The safe version of a user that we send to the browser (no password hash, no tokens).
userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: { countryCode: this.phone.countryCode, number: this.phone.number },
    language: this.language,
    settings: this.settings ? this.settings.toObject() : {},
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('User', userSchema);
