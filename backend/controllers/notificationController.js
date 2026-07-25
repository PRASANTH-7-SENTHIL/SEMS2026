const NotificationModel = require('../models/notificationModel');

const NotificationController = {
  async sendNotification(req, res) {
    try {
      const { user_id, message } = req.body;

      if (!user_id || !message) {
        return res.status(400).json({ error: 'User ID and message are required.' });
      }

      const notif = await NotificationModel.create(user_id, message);
      return res.status(201).json({
        message: 'Notification sent successfully',
        notification: notif
      });
    } catch (error) {
      console.error('Send notification error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getUserNotifications(req, res) {
    try {
      const { userId } = req.params;
      const notifs = await NotificationModel.findByUser(userId);
      return res.status(200).json({ notifications: notifs });
    } catch (error) {
      console.error('Get user notifications error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async markRead(req, res) {
    try {
      const { id } = req.params;
      await NotificationModel.markAsRead(id);
      return res.status(200).json({ message: 'Notification marked as read successfully' });
    } catch (error) {
      console.error('Mark notification read error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = NotificationController;
