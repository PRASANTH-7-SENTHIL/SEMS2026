const express = require('express');
const router = express.Router();
const TeamController = require('../controllers/teamController');
const authMiddleware = require('../middleware/authMiddleware');

// Only HR can register, edit, delete, or view all teams
router.post('/register', authMiddleware(['HR']), TeamController.registerTeam);
router.get('/', authMiddleware(['HR']), TeamController.getAllTeams);
router.delete('/', authMiddleware(['HR']), TeamController.deleteTeam);
router.delete('/:id', authMiddleware(['HR']), TeamController.deleteTeam);

module.exports = router;
