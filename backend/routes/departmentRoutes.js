const express = require('express');
const router = express.Router();
const db = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

// Get all departments
router.get('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const r = await db.query('SELECT * FROM departments ORDER BY id ASC');
    return res.status(200).json({ departments: r.rows });
  } catch (error) {
    console.error('Get all departments error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete department
router.delete('/:id', authMiddleware(['HR']), async (req, res) => {
  try {
    const id = req.params.id || req.query.id;
    if (!id) {
      return res.status(400).json({ error: 'Department ID is required.' });
    }
    await db.query('DELETE FROM departments WHERE id = ?', [id]);
    return res.status(200).json({ message: 'Department deleted successfully.' });
  } catch (error) {
    console.error('Delete department error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const id = req.query.id;
    if (!id) {
      return res.status(400).json({ error: 'Department ID is required.' });
    }
    await db.query('DELETE FROM departments WHERE id = ?', [id]);
    return res.status(200).json({ message: 'Department deleted successfully.' });
  } catch (error) {
    console.error('Delete department error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
