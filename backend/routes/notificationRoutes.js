const express = require('express');
const db = require('../config/db');
const { authenticateJWT, enforceOwnership } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateJWT, enforceOwnership);

router.get('/', async (req, res) => {
  try {
    const notifications = await db.query(
      `SELECT id, title, message, category, is_read, created_at
       FROM notifications
       WHERE hr_id = ? AND recipient_role = ? AND recipient_id = ?
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.scope.hrId, req.user.role, req.user.id]
    );
    return res.status(200).json({ notifications });
  } catch (err) {
    console.error('[notifications/get] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/read-all', async (req, res) => {
  try {
    await db.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE hr_id = ? AND recipient_role = ? AND recipient_id = ? AND is_read = FALSE`,
      [req.scope.hrId, req.user.role, req.user.id]
    );
    return res.status(200).json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('[notifications/read-all] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }
    const result = await db.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = ? AND hr_id = ? AND recipient_role = ? AND recipient_id = ?`,
      [id, req.scope.hrId, req.user.role, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.status(200).json({ message: 'Notification marked as read.' });
  } catch (err) {
    console.error('[notifications/read] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
});

module.exports = router;
