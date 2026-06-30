const Notification = require('../models/Notification');
const { notificationQueue } = require('../services/queue');

// Mock in-memory cache since Redis is not running
const memoryCache = new Map();

// Get unread notifications efficiently (Stage 1 & Stage 3)
const getUnreadNotifications = async (req, res) => {
  try {
    const studentId = parseInt(req.query.studentId);
    if (!studentId) return res.status(400).json({ error: "studentId required" });

    // Stage 4: Check Cache first
    const cacheKey = `unread_count:${studentId}`;
    let unreadCount = memoryCache.get(cacheKey);

    const notifications = await Notification.find({ studentId, isRead: false })
      .sort({ createdAt: -1 }) // Uses the composite index created in Stage 3
      .limit(50); // Pagination/Limit

    if (unreadCount === undefined) {
      unreadCount = notifications.length;
      memoryCache.set(cacheKey, unreadCount); // Cache in memory
    }

    res.json({
      success: true,
      data: notifications,
      unreadCount: parseInt(unreadCount)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Mark notification as read (Stage 1)
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findByIdAndUpdate(
      id,
      { isRead: true },
      { new: true }
    );

    if (notification) {
      // Invalidate cache
      const cacheKey = `unread_count:${notification.studentId}`;
      memoryCache.delete(cacheKey);
    }

    res.json({ success: true, message: "Marked as read" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Placements in last 7 days (Stage 3)
const getRecentPlacements = async (req, res) => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // Using distinct to get unique student IDs
    const studentIds = await Notification.distinct('studentId', {
      type: 'Placement',
      createdAt: { $gte: sevenDaysAgo }
    });

    res.json({ success: true, data: studentIds });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Admin: Notify All (Stage 5)
const notifyAll = async (req, res) => {
  try {
    const { studentIds, type, message } = req.body;
    if (!studentIds || !message) return res.status(400).json({ error: "Missing payload" });

    // 1. Bulk insert to DB for efficiency
    const docs = studentIds.map(id => ({
      studentId: id,
      type: type || 'Event',
      message
    }));
    await Notification.insertMany(docs);

    // 2. Add jobs to queue for async processing (Email + Push)
    const jobs = studentIds.map(id => ({
      name: 'send-notification',
      data: { studentId: id, message }
    }));
    
    // addBulk for performance
    await notificationQueue.addBulk(jobs);

    // Also emit websocket event (using the io instance attached to app)
    const io = req.app.get('socketio');
    if (io) {
      io.emit('new_notification', { type, message, isBulk: true });
    }

    res.json({ success: true, message: "Notifications queued for processing" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Priority Inbox (Stage 6)
const getPriorityInbox = async (req, res) => {
  try {
    const studentId = parseInt(req.query.studentId);
    if (!studentId) return res.status(400).json({ error: "studentId required" });

    // Fetch unread for user
    const unread = await Notification.find({ studentId, isRead: false });

    const WEIGHTS = {
      'Placement': 100,
      'Result': 50,
      'Event': 10
    };

    const sorted = unread.sort((a, b) => {
      const weightA = WEIGHTS[a.type] || 0;
      const weightB = WEIGHTS[b.type] || 0;
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();

      if (weightA !== weightB) {
        return weightB - weightA;
      }
      return timeB - timeA;
    });

    res.json({ success: true, data: sorted.slice(0, 10) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getUnreadNotifications,
  markAsRead,
  getRecentPlacements,
  notifyAll,
  getPriorityInbox
};
