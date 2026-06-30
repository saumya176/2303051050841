const express = require('express');
const router = express.Router();
const {
  getUnreadNotifications,
  markAsRead,
  getRecentPlacements,
  notifyAll,
  getPriorityInbox
} = require('../controllers/notificationController');

// User routes
router.get('/', getUnreadNotifications);
router.patch('/:id/read', markAsRead);
router.get('/priority', getPriorityInbox);
router.get('/recent-placements', getRecentPlacements);

// Admin routes
router.post('/admin/notify-all', notifyAll);

module.exports = router;
