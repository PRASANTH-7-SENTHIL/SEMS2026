const db = require('../config/db');

const NotificationModel = {
  async create(userId, message) {
    const sql = 'INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, FALSE)';
    const res = await db.query(sql, [userId, message]);
    return {
      id: res.rows[0]?.id || null,
      user_id: userId,
      message,
      is_read: false
    };
  },

  async findByUser(userId) {
    const sql = 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC';
    const res = await db.query(sql, [userId]);
    return res.rows;
  },

  async markAsRead(id) {
    const sql = 'UPDATE notifications SET is_read = TRUE WHERE id = ?';
    return await db.query(sql, [id]);
  }
};

module.exports = NotificationModel;
