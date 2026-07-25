const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

// Get all deleted logs
router.get('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const logsRes = await db.query('SELECT * FROM deleted_logs ORDER BY created_at DESC');
    let logs = logsRes.rows;
    if (req.user && req.user.role === 'HR') {
      const email = String(req.user.email || '').toLowerCase();
      const hrId = String(req.user.hr_id || req.user.id || '').toLowerCase();
      const name = String(req.user.name || '').toLowerCase();
      logs = logs.filter(l => {
        const by = String(l.deleted_by || '').toLowerCase();
        return by === email || by === hrId || by === name || by.includes('hr');
      });
    }
    return res.status(200).json({ logs });
  } catch (error) {
    console.error('Get deleted logs error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Record a manual deleted log
router.post('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const { item_type, deleted_id, name, reason } = req.body;
    const deletedBy = req.user?.name || 'HR Admin';
    await db.query(
      'INSERT INTO deleted_logs (item_type, deleted_id, name, deleted_by, reason) VALUES (?, ?, ?, ?, ?)',
      [item_type || 'GENERAL', deleted_id || 'N/A', name || '', deletedBy, reason || 'Deleted from dashboard']
    );
    return res.status(201).json({ message: 'Deleted log recorded.' });
  } catch (error) {
    console.error('Post deleted log error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
