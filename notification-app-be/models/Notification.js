const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  studentId: {
    type: Number,
    required: true,
  },
  type: {
    type: String,
    enum: ['Event', 'Result', 'Placement'],
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Stage 3: Adding indexes for optimized querying
// This significantly speeds up the query for unread notifications by a specific student, sorted by date.
notificationSchema.index({ studentId: 1, isRead: 1, createdAt: -1 });

// Index for fetching recent placements quickly
notificationSchema.index({ type: 1, createdAt: -1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
