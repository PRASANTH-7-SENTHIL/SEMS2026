const express = require('express');
const router = express.Router();
const LeadModel = require('../models/leadModel');
const authMiddleware = require('../middleware/authMiddleware');

// Get all team leads
router.get('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const hrUser = req.user?.role === 'HR' ? req.user : null;
    const leads = await LeadModel.getAll(hrUser);
    return res.status(200).json({ leads });
  } catch (error) {
    console.error('Get all leads error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete a team lead
router.delete('/:id', authMiddleware(['HR']), async (req, res) => {
  try {
    const id = req.params.id || req.query.id;
    if (!id) {
      return res.status(400).json({ error: 'Team Lead ID is required.' });
    }
    await LeadModel.deleteByTeamLeadId(id);
    return res.status(200).json({ message: 'Team Lead deleted successfully.' });
  } catch (error) {
    console.error('Delete lead error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/', authMiddleware(['HR']), async (req, res) => {
  try {
    const id = req.query.id;
    if (!id) {
      return res.status(400).json({ error: 'Team Lead ID is required.' });
    }
    await LeadModel.deleteByTeamLeadId(id);
    return res.status(200).json({ message: 'Team Lead deleted successfully.' });
  } catch (error) {
    console.error('Delete lead error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
