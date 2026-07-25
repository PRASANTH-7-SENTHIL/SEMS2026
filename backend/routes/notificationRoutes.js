const express = require('express');
const router = express.Router();
const NotificationController = require('../controllers/notificationController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/send', authMiddleware(['HR', 'TEAM_LEAD']), NotificationController.sendNotification);
router.get('/user/:userId', authMiddleware(), NotificationController.getUserNotifications);
router.put('/:id/read', authMiddleware(), NotificationController.markRead);

module.exports = router;
