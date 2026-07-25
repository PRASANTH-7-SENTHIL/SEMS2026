const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

// Get announcements
router.get('/', authMiddleware(['HR', 'TEAM_LEAD', 'EMPLOYEE']), async (req, res) => {
  try {
    const userRole = req.user.role;
    let sql = 'SELECT * FROM announcements';
    const params = [];

    if (userRole === 'EMPLOYEE') {
      sql += " WHERE target_role IN ('ALL', 'EMPLOYEE')";
    } else if (userRole === 'TEAM_LEAD' || userRole === 'LEAD') {
      sql += " WHERE target_role IN ('ALL', 'LEAD', 'TEAM_LEAD')";
    }

    sql += ' ORDER BY created_at DESC';
    const r = await db.query(sql, params);
    return res.status(200).json({ announcements: r.rows });
  } catch (error) {
    console.error('Fetch announcements error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Create Announcement
router.post('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const { title, content, image_url, target_role } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const sql = `
      INSERT INTO announcements (title, content, image_url, created_by, target_role)
      VALUES (?, ?, ?, ?, ?)
    `;
    const r = await db.query(sql, [
      title,
      content,
      image_url || null,
      req.user.id || 'HR',
      target_role || 'ALL'
    ]);

    return res.status(201).json({
      message: 'Announcement created successfully',
      announcement: r.rows[0]
    });
  } catch (error) {
    console.error('Create announcement error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
